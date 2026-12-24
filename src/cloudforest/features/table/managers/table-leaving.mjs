// A replay starts from the saved setup.
import { readBoardViews } from "../adapters/board-script.mjs";
import { questionWindow } from "./question-window.mjs";
import {
	tablePauseFocus,
	focusStoredTableTarget,
	isVisiblePlayTarget,
	focusPlay,
} from "./focus.mjs";
import { table, pageDocument } from "../../../board-page.mjs";
import { readMovingSeat } from "./seats.mjs";
import { PICK, SUITS_BUTTON } from "../consts/table-markup.mjs";
import { tableScene, previousView } from "./table-painting.mjs";
import {
	playing,
	reviewing,
	lostTable,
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
} from "../../../consts/game-vocabulary.mjs";
import {
	writeSpokenWord,
	formatWord,
} from "../../../adapters/script-words.mjs";
import { confirmingEnd } from "./pause.mjs";
import { resolveSelectedOffer, isOfferReady } from "../../../engine/offer.mjs";
import {
	motionBusy,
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
	paintControlDisabled,
} from "../adapters/table-controls.mjs";
import {
	readDrawControl,
	readTableHeading,
} from "../adapters/focus-controls.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";

let isSetupReview;
let readPreferences;
let loadAnswerIndex;
let openReplaySetup;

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

const NOTE_DURATION_TOKEN = "--snd-note";
export function focusTableAfterPlay(tablePosition, { action, handover }) {
	if (
		action === "resume" &&
		(!isQuestionHidden(questionWindow) ||
			(tablePauseFocus && focusStoredTableTarget()))
	)
		return;
	readBoardViews().focusAfterTableAction(tablePosition, {
		table,
		seat: readMovingSeat(),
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
		!lostTable &&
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
export function playSceneSounds(cues) {
	if (!soundOn) return;
	for (const cue of cues) {
		const delay =
			cue.after === "cardTurn"
				? readMilliseconds(NOTE_DURATION_TOKEN) * 2
				: cue.after === "verdict"
					? readMilliseconds("--dur-turn")
					: 0;
		play(cue.name, delay);
	}
}
export function onTableEvent(event, tablePosition) {
	if (
		tablePosition.phase === "suit" &&
		previousView?.phase !== "suit" &&
		event.type === "effectChoice"
	)
		showSuitChoice();
	if (event.type === "verdict")
		for (const row of event.seatOutcomes) {
			const key =
				row.outcome === "late"
					? "verdict.noAnswer"
					: row.outcome === VERDICT_WRONG &&
							tablePosition.question.mode === ANSWERS_ALOUD
						? "verdict.missed"
						: "verdict." + row.outcome;
			writeSpokenWord(formatWord(key));
		}
}
export async function startConfirmedRestart(control) {
	if (isControlDisabled(control) || lostTable || !confirmingEnd) return;
	const draft =
		(reviewing
			? null
			: readPreferences().readSettingsForTable(playing.table.tableId)) ??
		playDraft;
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
		showGameProblem(
			new Error("The table cannot restart with its current settings"),
		);
		return;
	}
	paintControlDisabled(control, true);
	try {
		if (motionBusy) {
			stopTableMotion();
			await tableMotionDone;
			applyTableMotionFreeze(false);
		}
		clearTurnLightHold();
		const result = await playing.start(buildEngineDraft(draft, readPlayName));
		if (!result.table)
			showGameProblem(
				new Error("The table cannot restart with its current settings"),
			);
		else if (playing.table.tableId !== before && !lostTable) startPlayClock();
	} finally {
		paintControlDisabled(control, false);
	}
}

export async function startReplayPosition() {
	const draft =
		(reviewing
			? null
			: readPreferences().readSettingsForTable(playing.table.tableId)) ??
		playDraft;
	await Promise.all([
		loadAnswerIndex(),
		loadTableStyles(),
		loadDecks(draft.areas),
	]);
	openReplaySetup(draft);
}

export async function showGameChoice() {
	if (!reviewing) await playing.clearPlaySession();
	writePageAddress("index.html");
}

let heldWake;
let requestingWake;
