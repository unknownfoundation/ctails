// A replay starts from the saved setup.
import { questionWindow } from "./question-window.mjs";
import {
	tablePauseFocus,
	restoreTableFocus,
	visiblePlayTarget,
	focusPlay,
} from "./focus.mjs";
import { table, pageDocument } from "../../../board-page.mjs";
import { mover } from "./seats.mjs";
import {
	DRAW_CARD,
	PAGE_HEADING,
	PICK,
	SUITS_BUTTON,
	END_AGAIN,
} from "../../../consts/table-markup.mjs";
import { tableScene, previousView } from "./table-painting.mjs";
import {
	playing,
	reviewing,
	lostTable,
	playDraft,
	playingCards,
	validSetupPortraits,
	engineDraft,
	playName,
} from "./table-opening.mjs";
import {
	reviewSetup,
	preferences,
	loadAnswerIndex,
} from "../../setup/managers/areas.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	showGameProblem,
	styleTable,
	loadDecks,
} from "../../../adapters/parts.mjs";
import { soundOn, play } from "./sound-cues.mjs";
import { readMilliseconds } from "./token-reads.mjs";
import { openSuitChoice } from "./pile-motion.mjs";
import {
	STATE_WRONG,
	ANSWERS_ALOUD,
} from "../../../engine/game-vocabulary.mjs";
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
import { setGame, openSet } from "../../setup/managers/setup.mjs";

const NOTE_DURATION_TOKEN = "--snd-note";
export function focusTableAfterPlay(t, { action, handover }) {
	if (
		action === "resume" &&
		(!questionWindow.hidden || (tablePauseFocus && restoreTableFocus()))
	)
		return;
	window.CTales.forestBoards.focusAfterTableAction(t, {
		table,
		seat: mover(),
		drawButton: pageDocument.getElementById(DRAW_CARD),
		focusTarget: tableScene.focus,
		heading: pageDocument.getElementById(PAGE_HEADING),
		handover,
		action,
		pickSelector: PICK,
		suitSelector: SUITS_BUTTON,
		visiblePlayTarget,
		focusPlay,
	});
}
export function updatePlayWake() {
	const wanted = () =>
		playing?.table &&
		!reviewing &&
		!reviewSetup &&
		!lostTable &&
		!pageDocument.hidden &&
		!playing.table.endReason &&
		!playing.table.covers.length &&
		gameData.shared.keepScreenAwake;
	if (!wanted()) {
		if (heldWake) heldWake.release().catch(showGameProblem);
		return;
	}
	if (heldWake || requestingWake || !navigator.wakeLock) return;
	requestingWake = true;
	navigator.wakeLock
		.request("screen")
		.then((lock) => {
			if (!wanted()) return lock.release();
			heldWake = lock;
			lock.addEventListener("release", () => {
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
					: row.outcome === STATE_WRONG && t.question.mode === ANSWERS_ALOUD
						? "verdict.missed"
						: "verdict." + row.outcome;
			tell(word(key));
		}
}
export async function restartFromConfirmation(control) {
	if (control.disabled || lostTable || !confirmingEnd) return;
	const draft =
		(reviewing ? null : preferences.forTable(playing.table.tableId)) ??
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
	control.disabled = true;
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
		control.disabled = false;
	}
}

export async function replayPosition() {
	const draft =
		(reviewing ? null : preferences.forTable(playing.table.tableId)) ??
		playDraft;
	await Promise.all([loadAnswerIndex(), styleTable(), loadDecks(draft.areas)]);
	setGame(draft.game, draft);
	openSet(1, pageDocument.getElementById(END_AGAIN));
}

export async function returnToGameChoice() {
	if (!reviewing) await playing.home();
	location.assign("index.html");
}

let heldWake;
let requestingWake;
