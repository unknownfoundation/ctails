// A replay starts from the saved setup.
import { CARD_TURN_CUE_NOTE_COUNT } from "../../../config/table-motion.mjs";
import { readBoardViews } from "../adapters/board-script.mjs";
import { questionWindow } from "./question-window.mjs";
import {
	tablePauseFocus,
	focusStoredTableTarget,
	focusPlay,
} from "./focus.mjs";
import { table, pageDocument } from "../../../board-page.mjs";
import { readTableTurnSeat } from "./seats.mjs";
import { PICK, SUITS_BUTTON } from "../consts/table-markup.mjs";
import { tableScene, previousView } from "./table-painting.mjs";
import {
	playing,
	reviewing,
	isTableLost,
	playDraft,
	playingCards,
	hasValidSetupPortraits,
	readPlayName,
} from "./table-opening.mjs";
import { buildEngineDraft } from "../../../engine/table-seats.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	showGameProblem,
	loadTableStyles,
	loadDecks,
} from "../../../adapters/parts.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { showSuitChoice } from "./pile-motion.mjs";
import {
	VERDICT_WRONG,
	ANSWERS_ALOUD,
	VERDICT_LATE,
	PHASE_SUIT,
	ACTION_RESUME,
} from "../../../consts/game-vocabulary.mjs";
import {
	writeSpokenWord,
	formatWord,
} from "../../../adapters/script-words.mjs";
import { isConfirmingEnd } from "./pause.mjs";
import { resolveSelectedOffer, isOfferReady } from "../../../engine/offer.mjs";
import {
	isMotionBusy,
	stopTableMotion,
	tableMotionDone,
	applyTableMotionFreeze,
} from "./table-motion.mjs";
import { clearTurnLightHold } from "./seat-lights.mjs";
import { startPlayClock } from "./table-session-actions.mjs";
import { writePageAddress } from "../../../adapters/page-history.mjs";
import { isPageHidden } from "../../../adapters/page-lifecycle.mjs";
import {
	bindReleasedWakeLock,
	readWakeLock,
	loadScreenWakeLock,
} from "../adapters/play-page.mjs";
import {
	isControlDisabled,
	writeControlDisabled,
} from "../adapters/table-controls.mjs";
import {
	readDrawControl,
	readTableHeading,
	isVisiblePlayTarget,
} from "../adapters/focus-controls.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";

const RESTART_UNAVAILABLE_MESSAGE =
	"The table cannot restart with its current settings";

let isSetupReview;
let readPreferences;
let loadAnswerIndex;
let openReplaySetup;
let heldWake;
let requestingWake;

export function bindTableLeaving({
	isSetupReview: readSetupReview,
	readPreferences: readTablePreferences,
	loadAnswerIndex: readAnswerIndex,
	openReplaySetup: reopenSetup,
}) {
	isSetupReview = readSetupReview;
	readPreferences = readTablePreferences;
	loadAnswerIndex = readAnswerIndex;
	openReplaySetup = reopenSetup;
}

const NOTE_DURATION_TOKEN = "--sound-note";
export function focusTableAfterPlay(tablePosition, { action, handover }) {
	if (
		action === ACTION_RESUME &&
		(!isQuestionHidden(questionWindow) ||
			(tablePauseFocus && focusStoredTableTarget()))
	)
		return;
	readBoardViews().focusAfterTableAction(tablePosition, {
		table,
		seat: readTableTurnSeat(),
		drawButton: readDrawControl(pageDocument),
		focusTarget: tableScene.focus,
		heading: readTableHeading(pageDocument),
		handover,
		action,
		pickSelector: PICK,
		suitSelector: SUITS_BUTTON,
		isVisiblePlayTarget,
		focusPlay,
	});
}
export function applyPlayWake() {
	const isWakeWanted = () =>
		playing?.table &&
		!reviewing &&
		!isSetupReview() &&
		!isTableLost &&
		!isPageHidden(pageDocument) &&
		!playing.table.endReason &&
		!playing.table.covers.length &&
		gameData.shared.keepScreenAwake;
	if (!isWakeWanted()) {
		if (heldWake) heldWake.release().catch(showGameProblem);
		return;
	}
	if (heldWake || requestingWake) return;
	const wakeLock = readWakeLock();
	if (!wakeLock) return;
	requestingWake = true;
	loadScreenWakeLock(wakeLock)
		.then((lock) => {
			if (!isWakeWanted()) return lock.release();
			heldWake = lock;
			bindReleasedWakeLock(lock, () => {
				if (heldWake === lock) heldWake = null;
			});
		})
		.catch(showGameProblem)
		.finally(() => {
			requestingWake = false;
		});
}
export function applySceneSoundCues(cues) {
	if (!soundOn) return;
	for (const cue of cues) {
		let delay;
		if (cue.after === "cardTurn") {
			delay = readMilliseconds(NOTE_DURATION_TOKEN) * CARD_TURN_CUE_NOTE_COUNT;
		} else {
			if (cue.after === "verdict") {
				delay = readMilliseconds("--dur-turn");
			} else {
				delay = 0;
			}
		}
		play(cue.name, delay);
	}
}
export function onTableEvent(event, tablePosition) {
	if (
		tablePosition.phase === PHASE_SUIT &&
		previousView?.phase !== PHASE_SUIT &&
		event.type === "effectChoice"
	)
		showSuitChoice();
	if (event.type === "verdict")
		for (const row of event.seatOutcomes) {
			let key;
			if (row.outcome === VERDICT_LATE) {
				key = "verdict.noAnswer";
			} else {
				if (
					row.outcome === VERDICT_WRONG &&
					tablePosition.question.mode === ANSWERS_ALOUD
				) {
					key = "verdict.missed";
				} else {
					key = `verdict.${row.outcome}`;
				}
			}
			writeSpokenWord(formatWord(key));
		}
}
export async function startConfirmedRestart(control) {
	if (isControlDisabled(control) || isTableLost || !isConfirmingEnd) return;
	const draft = readReplayDraft();
	const before = playing.table.tableId;
	const rule = gameData.offers[draft.game];
	const offer = resolveSelectedOffer({
		rule,
		cards: [...playingCards.values()],
		areas: draft.areas,
		seats: draft.seats.length,
	});
	if (
		!isOfferReady(rule, offer) ||
		(rule.listKits && !offer.counts.includes(draft.services)) ||
		(rule.heights && !offer.counts.includes(draft.height)) ||
		!hasValidSetupPortraits(draft.seats)
	) {
		showGameProblem(new Error(RESTART_UNAVAILABLE_MESSAGE));
		return;
	}
	writeControlDisabled(control, true);
	try {
		if (isMotionBusy) {
			stopTableMotion();
			await tableMotionDone;
			applyTableMotionFreeze(false);
		}
		clearTurnLightHold();
		const result = await playing.start(buildEngineDraft(draft, readPlayName));
		if (!result.table) showGameProblem(new Error(RESTART_UNAVAILABLE_MESSAGE));
		else if (playing.table.tableId !== before && !isTableLost) startPlayClock();
	} finally {
		writeControlDisabled(control, false);
	}
}

export async function startReplayPosition() {
	const draft = readReplayDraft();
	await Promise.all([
		loadAnswerIndex(),
		loadTableStyles(),
		loadDecks(draft.areas),
	]);
	openReplaySetup(draft);
}

function readReplayDraft() {
	return (
		(reviewing
			? null
			: readPreferences().readSettingsForTable(playing.table.tableId)) ??
		playDraft
	);
}

export async function showGameChoice() {
	if (!reviewing) await playing.clearPlaySession();
	writePageAddress("index.html");
}
