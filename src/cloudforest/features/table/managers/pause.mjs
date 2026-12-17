// The cover keeps the table in view while both clocks are stopped.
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
import { quietNextRulesReturn, soundOn, play } from "./sound-cues.mjs";
import {
	PAUSE_ART,
	PLAY_COVER,
	END_GAME,
	PAUSE_END,
} from "../../../consts/table-markup.mjs";
import { owlPeekDelay, nextOwlLine, OWL_SEED_OFFSET } from "./owl.mjs";
import { readMilliseconds } from "./token-reads.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	registerKeyAction,
	observeKeyboardInput,
} from "../../../../shared/keyboard/keyboard.mjs";
import { COVER_SLEPT, COVER_PAUSED } from "../../../engine/game-vocabulary.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { holdTable } from "./question-window.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { focusQuiet, rememberEndingFocus } from "./focus.mjs";
import { ABANDON } from "../../../engine/table.mjs";
import {
	reviewSetup,
	gameStorageUnavailable,
} from "../../setup/managers/areas.mjs";
import {
	ENDED_VISIT,
	RULES_TABLE_FRAGMENT,
} from "../../../consts/table-address.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";

let updatePlayWake;

export function connectPause({ updatePlayWake: updatePlayWakeInput }) {
	updatePlayWake = updatePlayWakeInput;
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
const PAUSE_OWL = ".pause-owl";
const PAUSE_BUBBLE = ".pause-bubble";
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
	window.history.replaceState(
		{ ...window.history.state, [RULES_DEPARTURE]: tableId },
		"",
	);
	// A cached return must not restore the visible Pause while the engine releases its covers.
	hidePauseCover();
	const rules = new URL(href);
	// File pages do not supply a referrer; Back still needs to identify a departure from play.
	if (rules.protocol === "file:")
		rules.hash = RULES_TABLE_FRAGMENT + rules.hash.slice(1);
	location.assign(rules.href);
}

export async function resumeAfterRules() {
	const id = window.history?.state?.[RULES_DEPARTURE];
	if (!id || !playing?.table || lostTable) return;
	if (id !== playing.table.tableId) {
		clearRulesDeparture();
		return;
	}
	if (
		pageDocument.hidden ||
		!playing.actions().some(({ type }) => type === "resume")
	)
		return;
	quietNextRulesReturn();
	clearRulesDeparture();
	await resumePlaying();
}

export function bindPauseCover() {
	pauseCover = $(PLAY_COVER, table);
	leaveEl = pageDocument.getElementById("leave");
	leaveEl.addEventListener("cancel", (event) => {
		event.preventDefault();
		resumePlaying();
	});
	pauseCover.addEventListener("click", (event) => {
		if (event.target.closest(PAUSE_OWL)) showPauseOwl("wake");
		else if (!event.target.closest(PAUSE_ART + ", .pause-actions"))
			resumePlaying();
	});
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
	rememberEndingFocus(pageDocument.getElementById(END_GAME));
	if (covers.length) return paintPlayCover(playing.table);
	return sendPlay("pause");
}

export function guardPlayHistory() {
	const state = window.history.state;
	if (state?.[TABLE_HISTORY] === AT_TABLE || window.history.length < 2) return;
	window.history.replaceState({ ...state, [TABLE_HISTORY]: BEFORE_TABLE }, "");
	window.history.pushState({ ...state, [TABLE_HISTORY]: AT_TABLE }, "");
}

export function leaveEndedTable() {
	if (window.history.state?.[TABLE_HISTORY] !== AT_TABLE) return showGameMenu();
	if (leavingByBack) {
		window.history.go(PREVIOUS_PAGE_OFFSET);
		return;
	}
	returningToMenu = true;
	window.history.back();
}

export function coverGame(on, why) {
	closeEndConfirmation();
	table.dataset.cover = on ? why : "";
	if (on) $(PAUSE_END, pauseCover).disabled = true;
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
	$(PAUSE_END, pauseCover).disabled = lostTable || !endGameAvailable(t);
	table.dataset.cover = confirmation ? "abandon" : covered ? reason : "";
	pausedIs(covered);
	holdTable();
	if (confirmation) {
		hidePauseCover();
		if (!leaveEl.open) {
			const lines = gameData.shared.owlVariants["cover.leave"];
			pageDocument.getElementById("leave-owl").textContent =
				lines[(t.seed + t.completedTurns) % lines.length];
			leaveEl.showModal();
			// the first action takes the focus quietly after a pointer or Back, with its ring only for the keyboard
			applyFocusReturn(leaveEl.querySelector("[autofocus]"));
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
			event.target !== $(PAUSE_OWL, pauseCover) ||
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

	window.addEventListener("popstate", (event) => {
		if (event.state?.[TABLE_HISTORY] !== BEFORE_TABLE) return;
		if (returningToMenu) {
			returningToMenu = false;
			return showGameMenu();
		}
		if (!playing?.table || playing.table.endReason || lostTable)
			return window.history.back();
		window.history.pushState({ ...event.state, [TABLE_HISTORY]: AT_TABLE }, "");
		confirmEndGame(true);
	});
}

function clearRulesDeparture() {
	const state = window.history.state;
	if (!Object.hasOwn(state ?? {}, RULES_DEPARTURE)) return;
	const rest = { ...state };
	delete rest[RULES_DEPARTURE];
	window.history.replaceState(rest, "");
}

function closePauseOwl() {
	const art = $(PAUSE_ART, pauseCover);
	delete art.dataset.owlMood;
	$(PAUSE_BUBBLE, art).textContent = "";
}

function quietPauseOwl() {
	window.clearTimeout(owlSleep);
	window.clearTimeout(owlPeek);
	closePauseOwl();
}

function schedulePausePeek() {
	owlPeek = window.setTimeout(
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
	const art = $(PAUSE_ART, pauseCover);
	const lines = gameData.owlBoardLines["pause." + mood];
	const index = nextOwlLine(lines, pauseLines[mood], pauseRandom);
	pauseLines[mood] = index;
	art.dataset.owlMood = mood;
	$(PAUSE_BUBBLE, art).textContent = lines[index];
	if (soundOn) play("critter");
	if (mood === "peek") {
		art.toggleAttribute("data-owl-eye", otherPeekEye);
		otherPeekEye = !otherPeekEye;
		schedulePausePeek();
	}
	owlSleep = window.setTimeout(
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
	const context = $(".pause-reason", pauseCover);
	const message =
		reason === "back"
			? "cover.back"
			: reason === COVER_SLEPT
				? "cover.slept"
				: null;
	context.hidden = !message;
	if (message) {
		context.dataset.label = message;
		context.textContent = word(message);
	}
	if (pauseShown) return;
	pauseShown = true;
	table.setAttribute("data-pause-window", "");
	pauseCover.setAttribute("data-window-open", "");
	holdTable();
	if (seed !== pauseSeed) {
		pauseSeed = seed;
		pauseRandom = buildSeededRandom((seed ^ OWL_SEED_OFFSET) >>> 0);
		pauseLines.peek = pauseLines.wake = -1;
		otherPeekEye = Boolean(seed % 2);
	}
	schedulePausePeek();
	focusQuiet(pageDocument.getElementById("cover-h"));
}

function hidePauseCover() {
	if (!pauseShown) return;
	pauseShown = false;
	table.removeAttribute("data-pause-window");
	pauseCover.removeAttribute("data-window-open");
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
		reviewing || reviewSetup
			? "index.html?" + PARAM.screen + "=setup"
			: "index.html";
	window.history.replaceState(
		{ [ENDED_VISIT]: gameStorageUnavailable },
		"",
		catalogue,
	);
	location.reload();
}

function projectPauseCover(t) {
	const returnedFromRules = Boolean(
		t.tableId && window.history.state?.[RULES_DEPARTURE] === t.tableId,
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
		if (
			!pauseShown ||
			event.repeat ||
			event.target.closest?.(
				"a[href],button,input,textarea,select,summary,[contenteditable]",
			)
		)
			return;
		showPauseOwl("wake");
		event.preventDefault();
	});
};
