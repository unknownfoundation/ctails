// A replay starts from the saved setup.
import { readBoardViews } from "../adapters/board-script.mjs";
import { questionWindow } from "./question-window.mjs";
import {
	tablePauseFocus,
	restoreTableFocus,
	isVisiblePlayTarget,
	focusPlay,
} from "./focus.mjs";
import { table, pageDocument } from "../../../board-page.mjs";
import { mover } from "./seats.mjs";
import { PICK, SUITS_BUTTON } from "../consts/table-markup.mjs";
import { tableScene, previousView } from "./table-painting.mjs";
import {
	playing,
	reviewing,
	lostTable,
	playDraft,
	playingCards,
	validSetupPortraits,
	playName,
} from "./table-opening.mjs";
import { engineDraft } from "../../../engine/table-seats.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	showGameProblem,
	styleTable,
	loadDecks,
} from "../../../adapters/parts.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { openSuitChoice } from "./pile-motion.mjs";
import {
	VERDICT_WRONG,
	ANSWERS_ALOUD,
} from "../../../consts/game-vocabulary.mjs";
import { tell, word } from "../../../adapters/script-words.mjs";
import { confirmingEnd } from "./pause.mjs";
import { selectedOffer, isOfferReady } from "../../../engine/offer.mjs";
import {
	motionBusy,
	finishTableMotion,
	tableMotionDone,
	freezeTableMotion,
} from "./table-motion.mjs";
import { releaseTurnLight } from "./seat-lights.mjs";
import { armPlayClock } from "./table-session-actions.mjs";
import { navigatePage } from "../../../adapters/page-history.mjs";
import { isPageHidden } from "../../../adapters/page-lifecycle.mjs";
import {
	observeReleasedWakeLock,
	readWakeLock,
	requestScreenWakeLock,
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

export function connectTableLeaving({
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
export function focusTableAfterPlay(t, { action, handover }) {
	if (
		action === "resume" &&
		(!isQuestionHidden(questionWindow) ||
			(tablePauseFocus && restoreTableFocus()))
	)
		return;
	readBoardViews().focusAfterTableAction(t, {
		table,
		seat: mover(),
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
export function updatePlayWake() {
	const wanted = () =>
		playing?.table &&
		!reviewing &&
		!isSetupReview() &&
		!lostTable &&
		!isPageHidden(pageDocument) &&
		!playing.table.endReason &&
		!playing.table.covers.length &&
		gameData.shared.keepScreenAwake;
	if (!wanted()) {
		if (heldWake) heldWake.release().catch(showGameProblem);
		return;
	}
	if (heldWake || requestingWake) return;
	const wakeLock = readWakeLock();
	if (!wakeLock) return;
	requestingWake = true;
	requestScreenWakeLock(wakeLock)
		.then((lock) => {
			if (!wanted()) return lock.release();
			heldWake = lock;
			observeReleasedWakeLock(lock, () => {
				if (heldWake === lock) heldWake = null;
			});
		})
		.catch(showGameProblem)
		.finally(() => {
			requestingWake = false;
		});
}
export function soundScene(cues) {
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
export function playTableEvent(e, t) {
	if (
		t.phase === "suit" &&
		previousView?.phase !== "suit" &&
		e.type === "effectChoice"
	)
		openSuitChoice();
	if (e.type === "verdict")
		for (const row of e.seatOutcomes) {
			const key =
				row.outcome === "late"
					? "verdict.noAnswer"
					: row.outcome === VERDICT_WRONG && t.question.mode === ANSWERS_ALOUD
						? "verdict.missed"
						: "verdict." + row.outcome;
			tell(word(key));
		}
}
export async function restartFromConfirmation(control) {
	if (isControlDisabled(control) || lostTable || !confirmingEnd) return;
	const draft =
		(reviewing ? null : readPreferences().forTable(playing.table.tableId)) ??
		playDraft;
	const before = playing.table.tableId;
	const rule = gameData.offers[draft.game];
	const offer = selectedOffer({
		rule,
		cards: [...playingCards.values()],
		areas: draft.areas,
		seats: draft.seats.length,
	});
	if (
		!isOfferReady(rule, offer) ||
		(rule.listKits && !offer.counts.includes(draft.services)) ||
		(rule.heights && !offer.counts.includes(draft.height)) ||
		!validSetupPortraits(draft.seats)
	) {
		showGameProblem(
			new Error("The table cannot restart with its current settings"),
		);
		return;
	}
	paintControlDisabled(control, true);
	try {
		if (motionBusy) {
			finishTableMotion();
			await tableMotionDone;
			freezeTableMotion(false);
		}
		releaseTurnLight();
		const result = await playing.start(engineDraft(draft, playName));
		if (!result.table)
			showGameProblem(
				new Error("The table cannot restart with its current settings"),
			);
		else if (playing.table.tableId !== before && !lostTable) armPlayClock();
	} finally {
		paintControlDisabled(control, false);
	}
}

export async function replayPosition() {
	const draft =
		(reviewing ? null : readPreferences().forTable(playing.table.tableId)) ??
		playDraft;
	await Promise.all([loadAnswerIndex(), styleTable(), loadDecks(draft.areas)]);
	openReplaySetup(draft);
}

export async function returnToGameChoice() {
	if (!reviewing) await playing.home();
	navigatePage("index.html");
}

let heldWake;
let requestingWake;
