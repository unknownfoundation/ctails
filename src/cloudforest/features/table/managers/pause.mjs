// The cover keeps the table in view while both clocks are stopped.
import { paintLeaveOwl } from "../views/pause-cover.mjs";
import {
	readLeaveAction,
	readLeaveOwl,
	readPauseCoverControls,
	bindPauseCoverListeners,
} from "../adapters/pause-controls.mjs";
import { playing, isTableLost, reviewing } from "./table-opening.mjs";
import {
	applyPlayIntent,
	startPlayingAgain,
} from "./table-session-actions.mjs";
import {
	RULES_DEPARTURE,
	pageDocument,
	findElement,
	familyKeyboardBindings,
	table,
	parameterNames,
	paintLanternPressed,
} from "../../../board-page.mjs";
import {
	writeQuietRulesReturn,
	soundOn,
	play,
} from "../../../adapters/sound-cues.mjs";
import { calculateOwlPeekDelay, OWL_SEED_OFFSET } from "../engine/owl.mjs";
import { selectNextOwlLine } from "../../../engine/owl-prompt.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	bindKeyAction,
	bindKeyboardInput,
	hasKeyModifier,
} from "../../../../shared/keyboard/keyboard.mjs";
import {
	COVER_SLEPT,
	COVER_PAUSED,
	COVER_REASON_PAUSE,
	COVER_REASON_AWAY,
	COVER_REASON_SLEEP,
	ACTION_PAUSE,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ACTION_RESUME,
} from "../../../consts/game-vocabulary.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { applyTableHold } from "./question-window.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { focusQuiet, applyStoredEndingFocus } from "./focus.mjs";
import { ABANDON } from "../engine/table.mjs";
import {
	ENDED_VISIT,
	RULES_TABLE_FRAGMENT,
} from "../../../consts/table-address.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import {
	writePreviousVisit,
	writeVisitOffset,
	writePageAddress,
	bindHistoryReturn,
	writeNewVisit,
	readVisitCount,
	readVisitState,
	writeCurrentVisit,
	writeCurrentVisitAddress,
} from "../../../adapters/page-history.mjs";
import {
	clearPageTask,
	isPageHidden,
	writePageReload,
	schedulePageTask,
} from "../../../adapters/page-lifecycle.mjs";
import {
	paintClearedPauseOwl,
	paintEndControl,
	paintPauseEye,
	paintPauseOwl,
	paintPauseReason,
	paintPauseWindow,
} from "../views/pause-cover.mjs";
import {
	readInteractiveTarget,
	isLeaveShowing,
	readEndControl,
	readPauseArt,
	readPauseHeading,
	readPauseOwl,
} from "../adapters/pause-controls.mjs";
import { paintTableCover } from "../views/table-cover.mjs";

let applyPlayWake;
let isSetupReview;
let isGameStorageUnavailable;

export function bindPause({
	applyPlayWake: updatePlayWakeInput,
	isSetupReview: readSetupReview,
	isGameStorageUnavailable: readGameStorageUnavailable,
}) {
	applyPlayWake = updatePlayWakeInput;
	isSetupReview = readSetupReview;
	isGameStorageUnavailable = readGameStorageUnavailable;
}

let pauseCover;
let leaveElement;
export let isPauseShown;
export let isConfirmingEnd;
let leavingByBack;
let returningToMenu;
// Two entries for one live visit give Back a same-document edge before it can leave the table.
const TABLE_HISTORY = "forestTableHistory";
const BEFORE_TABLE = "before";
const AT_TABLE = "playing";
const PREVIOUS_PAGE_OFFSET = -2;
let owlSleep;
let owlPeek;
let pauseRandom;
let pauseSeed;
const pauseLines = { peek: -1, wake: -1 };
let otherPeekEye;
let backCover;

export async function showRulesFromTable(linkAddress) {
	const tableId = playing.table.tableId;
	await applyPlayIntent(ACTION_PAUSE);
	if (
		playing.table?.tableId !== tableId ||
		!playing.table.covers.includes(COVER_REASON_PAUSE)
	)
		return;
	writeCurrentVisit({ ...readVisitState(), [RULES_DEPARTURE]: tableId });
	// A cached return must not restore the visible Pause while the engine releases its covers.
	hidePauseCover();
	const rules = new URL(linkAddress);
	// File pages do not supply a referrer; Back still needs to identify a departure from play.
	if (rules.protocol === "file:")
		rules.hash = RULES_TABLE_FRAGMENT + rules.hash.slice(1);
	writePageAddress(rules.href);
}

export async function startAfterRules() {
	const id = readVisitState()?.[RULES_DEPARTURE];
	if (!(id && playing?.table) || isTableLost) return;
	if (id !== playing.table.tableId) {
		clearRulesDeparture();
		return;
	}
	if (
		isPageHidden(pageDocument) ||
		!playing.actions().some(({ type }) => type === ACTION_RESUME)
	)
		return;
	writeQuietRulesReturn();
	clearRulesDeparture();
	await startPlayingAgain();
}

export function bindPauseCover() {
	const { cover, leave } = readPauseCoverControls({
		page: pageDocument,
		table,
		findElement,
	});

	bindPauseCoverListeners(cover, leave, {
		resume: startPlayingAgain,
		wake: () => showPauseOwl("wake"),
	});
	pauseCover = cover;
	leaveElement = leave;
}

export function showEndConfirmation(byBack = false) {
	if (isTableLost || playing.table.endReason) return;
	const covers = playing.table.covers;
	if (covers.length && !isEndGameAvailable(playing.table)) return;
	if (isConfirmingEnd) {
		if (byBack) leavingByBack = true;
		return;
	}
	isConfirmingEnd = true;
	leavingByBack = byBack;
	applyStoredEndingFocus(readEndControl(pageDocument));
	if (covers.length) return paintPlayCover(playing.table);
	return applyPlayIntent(ACTION_PAUSE);
}

export function applyPlayHistoryGuard() {
	const state = readVisitState();
	if (state?.[TABLE_HISTORY] === AT_TABLE || readVisitCount() < 2) return;
	writeCurrentVisit({ ...state, [TABLE_HISTORY]: BEFORE_TABLE });
	writeNewVisit({ ...state, [TABLE_HISTORY]: AT_TABLE });
}

export function startEndedTableDeparture() {
	if (readVisitState()?.[TABLE_HISTORY] !== AT_TABLE) return showGameMenu();
	if (leavingByBack) {
		writeVisitOffset(PREVIOUS_PAGE_OFFSET);
		return;
	}
	returningToMenu = true;
	writePreviousVisit();
}

export function paintGameCover(on, why) {
	hideEndConfirmation();
	paintTableCover(table, on ? why : "");
	if (on) paintEndControl(pauseCover, findElement, true);
	paintLanternPressed(on);
	applyTableHold();
	if (on) showPauseCover(why, playing.table.seed);
	else hidePauseCover();
}

// biome-ignore lint/suspicious/useAwait: async keeps a synchronous throw or return as a rejection or fulfilment, as the real asynchronous API does
export async function paintPlayCover(tablePosition, action) {
	if (action === ACTION_VISIBLE) backCover = "back";
	if (action === ACTION_WAKE) backCover = COVER_SLEPT;
	if (!tablePosition.covers.length) {
		backCover = null;
		clearRulesDeparture();
	}
	const { returnedFromRules, covered, confirmation, reason } =
		buildPauseCover(tablePosition);
	if (!confirmation) hideEndConfirmation();
	paintEndControl(
		pauseCover,
		findElement,
		isTableLost || !isEndGameAvailable(tablePosition),
	);
	const resolveCoverReason = () => {
		if (confirmation) {
			return "abandon";
		}
		if (covered) {
			return reason;
		}
		return "";
	};
	paintTableCover(table, resolveCoverReason());
	paintLanternPressed(covered);
	applyTableHold();
	if (confirmation) {
		hidePauseCover();
		if (!isLeaveShowing(leaveElement)) {
			const lines = gameData.shared.owlVariants["cover.leave"];
			// the first action takes the focus quietly after a pointer or Back, with its ring only for the keyboard
			paintLeaveOwl(
				readLeaveOwl(pageDocument),
				lines[
					(tablePosition.seed + tablePosition.completedTurns) % lines.length
				],
			);
			leaveElement.showModal();
			applyFocusReturn(readLeaveAction(leaveElement));
		}
	} else if (covered && !returnedFromRules)
		showPauseCover(reason, tablePosition.seed);
	else hidePauseCover();
	applyPlayWake();
}

// A left tab or a sleeping device covers the table until the player returns, so End game waits for that return.
function isEndGameAvailable({ covers }) {
	const isInterrupted =
		covers.includes(COVER_REASON_AWAY) || covers.includes(COVER_REASON_SLEEP);
	return (
		!isInterrupted && playing.actions().some(({ type }) => type === ABANDON)
	);
}

export function applyBackCover(cover) {
	backCover = cover;
}

export function startPause() {
	isPauseShown = false;
	isConfirmingEnd = false;
	leavingByBack = false;
	returningToMenu = false;
	otherPeekEye = false;

	bindKeyboardInput((event) => {
		if (
			!isPauseShown ||
			event.target !== readPauseOwl(pauseCover, findElement) ||
			event.repeat ||
			event.shiftKey ||
			hasKeyModifier(event)
		)
			return;
		const mainAction = familyKeyboardBindings.find(
			(binding) => binding.action === "pressMainAction",
		);
		if (!mainAction.keys.includes(event.key)) return;
		event.preventDefault();
		startPlayingAgain();
	});

	bindHistoryReturn((event) => {
		if (event.state?.[TABLE_HISTORY] !== BEFORE_TABLE) return;
		if (returningToMenu) {
			returningToMenu = false;
			return showGameMenu();
		}
		if (!playing?.table || playing.table.endReason || isTableLost)
			return writePreviousVisit();
		writeNewVisit({ ...event.state, [TABLE_HISTORY]: AT_TABLE });
		showEndConfirmation(true);
	});
}

function clearRulesDeparture() {
	const state = readVisitState();
	if (!Object.hasOwn(state ?? {}, RULES_DEPARTURE)) return;
	const rest = { ...state };
	delete rest[RULES_DEPARTURE];
	writeCurrentVisit(rest);
}

function hidePauseOwl() {
	paintClearedPauseOwl(pauseCover, findElement);
}

function stopPauseOwl() {
	clearPageTask(owlSleep);
	clearPageTask(owlPeek);
	hidePauseOwl();
}

function schedulePausePeek() {
	owlPeek = schedulePageTask(
		() => showPauseOwl("peek"),
		calculateOwlPeekDelay(
			pauseRandom,
			readMilliseconds("--pause-peek-first"),
			readMilliseconds("--pause-peek-last"),
		),
	);
}

function showPauseOwl(mood) {
	stopPauseOwl();
	const art = readPauseArt(pauseCover, findElement);
	const lines = gameData.owlBoardLines[`pause.${mood}`];
	const index = selectNextOwlLine(lines, pauseLines[mood], pauseRandom);
	pauseLines[mood] = index;
	paintPauseOwl({ art, findElement, mood, line: lines[index] });
	if (soundOn) play("critter");
	if (mood === "peek") {
		paintPauseEye(art, otherPeekEye);
		otherPeekEye = !otherPeekEye;
		schedulePausePeek();
	}
	owlSleep = schedulePageTask(
		() => {
			hidePauseOwl();
			if (mood === "wake") schedulePausePeek();
		},
		mood === "wake"
			? gameData.pauseOwlLookMilliseconds
			: readMilliseconds("--pause-lid-open") +
					readMilliseconds("--pause-peek-hold"),
	);
}

function showPauseCover(reason, seed) {
	let message;
	if (reason === "back") {
		message = "cover.back";
	} else {
		if (reason === COVER_SLEPT) {
			message = "cover.slept";
		} else {
			message = null;
		}
	}
	paintPauseReason({
		cover: pauseCover,
		findElement,
		message,
		readWord: formatWord,
	});
	if (isPauseShown) return;
	isPauseShown = true;
	paintPauseWindow(table, pauseCover, true);
	applyTableHold();
	if (seed !== pauseSeed) {
		pauseSeed = seed;
		pauseRandom = buildSeededRandom((seed ^ OWL_SEED_OFFSET) >>> 0);
		pauseLines.peek = pauseLines.wake = -1;
		otherPeekEye = Boolean(seed % 2);
	}
	schedulePausePeek();
	focusQuiet(readPauseHeading(pageDocument));
}

function hidePauseCover() {
	if (!isPauseShown) return;
	isPauseShown = false;
	paintPauseWindow(table, pauseCover, false);
	applyTableHold();
	stopPauseOwl();
}

function hideEndConfirmation() {
	isConfirmingEnd = false;
	leavingByBack = false;
	if (leaveElement?.open) leaveElement.close();
}

function showGameMenu() {
	const catalogue =
		reviewing || isSetupReview()
			? `index.html?${parameterNames.screen}=setup`
			: "index.html";
	writeCurrentVisitAddress(
		{ [ENDED_VISIT]: isGameStorageUnavailable() },
		catalogue,
	);
	writePageReload();
}

function buildPauseCover(tablePosition) {
	const returnedFromRules = Boolean(
		tablePosition.tableId &&
			readVisitState()?.[RULES_DEPARTURE] === tablePosition.tableId,
	);
	const { covers } = tablePosition;
	const covered = covers.length > 0;
	// The confirmation is a view of an ordinary engine pause, never a distinct saved position.
	const confirmation =
		isConfirmingEnd &&
		covers.length === 1 &&
		covers[0] === COVER_REASON_PAUSE &&
		!isTableLost;
	// A rules return is not a tab departure while its lifecycle events settle.
	let reason;
	if (returnedFromRules) {
		reason = COVER_PAUSED;
	} else {
		if (covers.includes(COVER_REASON_SLEEP)) {
			reason = COVER_SLEPT;
		} else {
			if (covers.includes(COVER_REASON_AWAY)) {
				reason = "away";
			} else {
				reason = backCover || COVER_PAUSED;
			}
		}
	}
	return { returnedFromRules, covered, confirmation, reason };
}

export const bindPauseOwlKeyAction = () => {
	bindKeyAction("wakePauseOwl", (event) => {
		if (!isPauseShown || event.repeat || readInteractiveTarget(event)) return;
		showPauseOwl("wake");
		event.preventDefault();
	});
};
