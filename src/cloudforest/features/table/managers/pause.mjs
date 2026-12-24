// The cover keeps the table in view while both clocks are stopped.
import { paintLeaveOwl } from "../views/pause-cover.mjs";
import {
	readLeaveAction,
	readLeaveOwl,
	readPauseCoverControls,
	writePauseCoverListeners,
} from "../adapters/pause-controls.mjs";
import { playing, lostTable, reviewing } from "./table-opening.mjs";
import { sendPlay, resumePlaying } from "./table-session-actions.mjs";
import {
	RULES_DEPARTURE,
	pageDocument,
	$,
	familyKeyboardBindings,
	table,
	PARAM,
	pausedIs,
} from "../../../board-page.mjs";
import {
	quietNextRulesReturn,
	soundOn,
	play,
} from "../../../adapters/sound-cues.mjs";
import { owlPeekDelay, OWL_SEED_OFFSET } from "../engine/owl.mjs";
import { nextOwlLine } from "../../../engine/owl-prompt.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	registerKeyAction,
	observeKeyboardInput,
} from "../../../../shared/keyboard/keyboard.mjs";
import { COVER_SLEPT, COVER_PAUSED } from "../../../consts/game-vocabulary.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { holdTable } from "./question-window.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { focusQuiet, rememberEndingFocus } from "./focus.mjs";
import { ABANDON } from "../engine/table.mjs";
import {
	ENDED_VISIT,
	RULES_TABLE_FRAGMENT,
} from "../../../consts/table-address.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import {
	backOneVisit,
	goToVisit,
	navigatePage,
	observeHistory,
	pushVisit,
	readVisitCount,
	readVisitState,
	replaceVisit,
	replaceVisitAddress,
} from "../../../adapters/page-history.mjs";
import {
	cancelPageTask,
	isPageHidden,
	reloadPage,
	schedulePageTask,
} from "../../../adapters/page-lifecycle.mjs";
import {
	clearPauseOwl,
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

let updatePlayWake;
let isSetupReview;
let isGameStorageUnavailable;

export function connectPause({
	updatePlayWake: updatePlayWakeInput,
	isSetupReview: readSetupReview,
	isGameStorageUnavailable: readGameStorageUnavailable,
}) {
	updatePlayWake = updatePlayWakeInput;
	isSetupReview = readSetupReview;
	isGameStorageUnavailable = readGameStorageUnavailable;
}

let pauseCover;
let leaveEl;
export let pauseShown;
export let confirmingEnd;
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

export async function openRulesFromTable(href) {
	const tableId = playing.table.tableId;
	await sendPlay("pause");
	if (
		playing.table?.tableId !== tableId ||
		!playing.table.covers.includes("pause")
	)
		return;
	replaceVisit({ ...readVisitState(), [RULES_DEPARTURE]: tableId });
	// A cached return must not restore the visible Pause while the engine releases its covers.
	hidePauseCover();
	const rules = new URL(href);
	// File pages do not supply a referrer; Back still needs to identify a departure from play.
	if (rules.protocol === "file:")
		rules.hash = RULES_TABLE_FRAGMENT + rules.hash.slice(1);
	navigatePage(rules.href);
}

export async function resumeAfterRules() {
	const id = readVisitState()?.[RULES_DEPARTURE];
	if (!id || !playing?.table || lostTable) return;
	if (id !== playing.table.tableId) {
		clearRulesDeparture();
		return;
	}
	if (
		isPageHidden(pageDocument) ||
		!playing.actions().some(({ type }) => type === "resume")
	)
		return;
	quietNextRulesReturn();
	clearRulesDeparture();
	await resumePlaying();
}

export function bindPauseCover() {
	const { cover, leave } = readPauseCoverControls({
		page: pageDocument,
		table,
		$,
	});

	writePauseCoverListeners(cover, leave, {
		resume: resumePlaying,
		wake: () => showPauseOwl("wake"),
	});
	pauseCover = cover;
	leaveEl = leave;
}

export function confirmEndGame(byBack = false) {
	if (lostTable || playing.table.endReason) return;
	const covers = playing.table.covers;
	if (covers.length && !endGameAvailable(playing.table)) return;
	if (confirmingEnd) {
		if (byBack) leavingByBack = true;
		return;
	}
	confirmingEnd = true;
	leavingByBack = byBack;
	rememberEndingFocus(readEndControl(pageDocument));
	if (covers.length) return paintPlayCover(playing.table);
	return sendPlay("pause");
}

export function guardPlayHistory() {
	const state = readVisitState();
	if (state?.[TABLE_HISTORY] === AT_TABLE || readVisitCount() < 2) return;
	replaceVisit({ ...state, [TABLE_HISTORY]: BEFORE_TABLE });
	pushVisit({ ...state, [TABLE_HISTORY]: AT_TABLE });
}

export function leaveEndedTable() {
	if (readVisitState()?.[TABLE_HISTORY] !== AT_TABLE) return showGameMenu();
	if (leavingByBack) {
		goToVisit(PREVIOUS_PAGE_OFFSET);
		return;
	}
	returningToMenu = true;
	backOneVisit();
}

export function coverGame(on, why) {
	closeEndConfirmation();
	paintTableCover(table, on ? why : "");
	if (on) paintEndControl(pauseCover, $, true);
	pausedIs(on);
	holdTable();
	if (on) showPauseCover(why, playing.table.seed);
	else hidePauseCover();
}

export async function paintPlayCover(t, action) {
	if (action === "visible") backCover = "back";
	if (action === "wake") backCover = COVER_SLEPT;
	if (!t.covers.length) {
		backCover = null;
		clearRulesDeparture();
	}
	const { returnedFromRules, covered, confirmation, reason } =
		projectPauseCover(t);
	if (!confirmation) closeEndConfirmation();
	paintEndControl(pauseCover, $, lostTable || !endGameAvailable(t));
	paintTableCover(table, confirmation ? "abandon" : covered ? reason : "");
	pausedIs(covered);
	holdTable();
	if (confirmation) {
		hidePauseCover();
		if (!isLeaveShowing(leaveEl)) {
			const lines = gameData.shared.owlVariants["cover.leave"];
			// the first action takes the focus quietly after a pointer or Back, with its ring only for the keyboard
			paintLeaveOwl(
				readLeaveOwl(pageDocument),
				lines[(t.seed + t.completedTurns) % lines.length],
			);
			leaveEl.showModal();
			applyFocusReturn(readLeaveAction(leaveEl));
		}
	} else if (covered && !returnedFromRules) showPauseCover(reason, t.seed);
	else hidePauseCover();
	updatePlayWake();
}

function endGameAvailable({ covers }) {
	const interruptedPause =
		covers.includes("pause") &&
		(covers.includes("away") || covers.includes("sleep"));
	return (
		!interruptedPause && playing.actions().some(({ type }) => type === ABANDON)
	);
}

let backCover;
export function rememberBackCover(cover) {
	backCover = cover;
}

export function initializePause() {
	pauseShown = false;
	confirmingEnd = false;
	leavingByBack = false;
	returningToMenu = false;
	otherPeekEye = false;

	observeKeyboardInput((event) => {
		if (
			!pauseShown ||
			event.target !== readPauseOwl(pauseCover, $) ||
			event.repeat ||
			event.shiftKey ||
			event.isComposing ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey
		)
			return;
		const mainAction = familyKeyboardBindings.find(
			(binding) => binding.action === "pressMainAction",
		);
		if (!mainAction.keys.includes(event.key)) return;
		event.preventDefault();
		resumePlaying();
	});

	observeHistory((event) => {
		if (event.state?.[TABLE_HISTORY] !== BEFORE_TABLE) return;
		if (returningToMenu) {
			returningToMenu = false;
			return showGameMenu();
		}
		if (!playing?.table || playing.table.endReason || lostTable)
			return backOneVisit();
		pushVisit({ ...event.state, [TABLE_HISTORY]: AT_TABLE });
		confirmEndGame(true);
	});
}

function clearRulesDeparture() {
	const state = readVisitState();
	if (!Object.hasOwn(state ?? {}, RULES_DEPARTURE)) return;
	const rest = { ...state };
	delete rest[RULES_DEPARTURE];
	replaceVisit(rest);
}

function closePauseOwl() {
	clearPauseOwl(pauseCover, $);
}

function quietPauseOwl() {
	cancelPageTask(owlSleep);
	cancelPageTask(owlPeek);
	closePauseOwl();
}

function schedulePausePeek() {
	owlPeek = schedulePageTask(
		() => showPauseOwl("peek"),
		owlPeekDelay(
			pauseRandom,
			readMilliseconds("--pause-peek-first"),
			readMilliseconds("--pause-peek-last"),
		),
	);
}

function showPauseOwl(mood) {
	quietPauseOwl();
	const art = readPauseArt(pauseCover, $);
	const lines = gameData.owlBoardLines["pause." + mood];
	const index = nextOwlLine(lines, pauseLines[mood], pauseRandom);
	pauseLines[mood] = index;
	paintPauseOwl(art, $, mood, lines[index]);
	if (soundOn) play("critter");
	if (mood === "peek") {
		paintPauseEye(art, otherPeekEye);
		otherPeekEye = !otherPeekEye;
		schedulePausePeek();
	}
	owlSleep = schedulePageTask(
		() => {
			closePauseOwl();
			if (mood === "wake") schedulePausePeek();
		},
		mood === "wake"
			? gameData.pauseOwlLookMilliseconds
			: readMilliseconds("--pause-lid-open") +
					readMilliseconds("--pause-peek-hold"),
	);
}

function showPauseCover(reason, seed) {
	const message =
		reason === "back"
			? "cover.back"
			: reason === COVER_SLEPT
				? "cover.slept"
				: null;
	paintPauseReason(pauseCover, $, message, word);
	if (pauseShown) return;
	pauseShown = true;
	paintPauseWindow(table, pauseCover, true);
	holdTable();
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
	if (!pauseShown) return;
	pauseShown = false;
	paintPauseWindow(table, pauseCover, false);
	holdTable();
	quietPauseOwl();
}

function closeEndConfirmation() {
	confirmingEnd = false;
	leavingByBack = false;
	if (leaveEl?.open) leaveEl.close();
}

function showGameMenu() {
	const catalogue =
		reviewing || isSetupReview()
			? "index.html?" + PARAM.screen + "=setup"
			: "index.html";
	replaceVisitAddress({ [ENDED_VISIT]: isGameStorageUnavailable() }, catalogue);
	reloadPage();
}

function projectPauseCover(t) {
	const returnedFromRules = Boolean(
		t.tableId && readVisitState()?.[RULES_DEPARTURE] === t.tableId,
	);
	const { covers } = t;
	const covered = covers.length > 0;
	// The confirmation is a view of an ordinary engine pause, never a distinct saved position.
	const confirmation =
		confirmingEnd && covers.length === 1 && covers[0] === "pause" && !lostTable;
	// A rules return is not a tab departure while its lifecycle events settle.
	const reason = returnedFromRules
		? COVER_PAUSED
		: covers.includes("sleep")
			? COVER_SLEPT
			: covers.includes("away")
				? "away"
				: backCover || COVER_PAUSED;
	return { returnedFromRules, covered, confirmation, reason };
}

export const registerPauseOwlKeyAction = () => {
	registerKeyAction("wakePauseOwl", (event) => {
		if (!pauseShown || event.repeat || readInteractiveTarget(event)) return;
		showPauseOwl("wake");
		event.preventDefault();
	});
};
