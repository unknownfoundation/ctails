// The cover keeps the table in view while both clocks are stopped.

import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import {
	bindKeyAction,
	bindKeyboardInput,
	hasKeyModifier,
} from "../../../../shared/keyboard/keyboard.mjs";
import {
	familyKeyboardBindings,
	findElement,
	pageDocument,
	paintLanternPressed,
	parameterNames,
	table,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import {
	bindHistoryReturn,
	readVisitCount,
	readVisitState,
	writeCurrentVisit,
	writeCurrentVisitAddress,
	writeNewVisit,
	writePageAddress,
	writePreviousVisit,
	writeVisitOffset,
} from "../../../adapters/page-history.mjs";
import {
	clearPageTask,
	isPageHidden,
	schedulePageTask,
	writePageReload,
} from "../../../adapters/page-lifecycle.mjs";
import {
	writeQuietRulesReturn,
	writeSoundCue,
} from "../../../adapters/sound-cues.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import {
	ACTION_ABANDON,
	ACTION_PAUSE,
	ACTION_RESUME,
	ACTION_VISIBLE,
	ACTION_WAKE,
	COVER_BACK,
	COVER_PAUSED,
	COVER_REASON_AWAY,
	COVER_REASON_PAUSE,
	COVER_REASON_SLEEP,
	COVER_SLEPT,
	PAGE_SCREEN,
	SOUND_CRITTER,
} from "../../../consts/game-vocabulary.mjs";
import { HOME_PAGE } from "../../../consts/resource-addresses.mjs";
import {
	ENDED_VISIT,
	RULES_DEPARTURE,
	RULES_TABLE_FRAGMENT,
} from "../../../consts/table-address.mjs";
import { selectNextOwlLine } from "../../../engine/owl-prompt.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import {
	bindPauseCoverListeners,
	isLeaveShowing,
	readEndControl,
	readInteractiveTarget,
	readLeaveAction,
	readLeaveOwl,
	readPauseArt,
	readPauseCoverControls,
	readPauseHeading,
	readPauseOwl,
} from "../adapters/pause-controls.mjs";
import { calculateMixedSeed } from "../engine/deck/random-draws.mjs";
import {
	buildPrompt,
	calculateOwlPeekDelay,
	OWL_SEED_OFFSET,
} from "../engine/owl.mjs";
import { findCoverReason } from "../engine/table-time.mjs";
import {
	paintClearedPauseOwl,
	paintEndControl,
	paintLeaveOwl,
	paintPauseEye,
	paintPauseOwl,
	paintPauseReason,
	paintPauseWindow,
} from "../views/pause-cover.mjs";
import { paintTableCover } from "../views/table-cover.mjs";
import { applyTableHold } from "./question-window.mjs";
import { applyQuietFocus, applyStoredEndingFocus } from "./table-focus.mjs";
import { isReviewing, isTableLost, playing } from "./table-opening.mjs";
import {
	applyPlayIntent,
	startPlayingAgain,
} from "./table-session-actions.mjs";

let applyPlayWake;

let isSetupReview;

let isGameStorageUnavailable;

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

const isEndGameAvailable = () => {
	return playing.actions().some(({ type }) => type === ACTION_ABANDON);
};

const clearRulesDeparture = () => {
	const state = readVisitState();
	if (!Object.hasOwn(state ?? {}, RULES_DEPARTURE)) return;
	const rest = { ...state };
	delete rest[RULES_DEPARTURE];
	writeCurrentVisit(rest);
};

const hidePauseOwl = () => {
	paintClearedPauseOwl(pauseCover, findElement);
};

const stopPauseOwl = () => {
	clearPageTask(owlSleep);
	clearPageTask(owlPeek);
	hidePauseOwl();
};

const hidePauseCover = () => {
	if (!isPauseShown) return;
	isPauseShown = false;
	paintPauseWindow(table, pauseCover, false);
	applyTableHold();
	stopPauseOwl();
};

const hideEndConfirmation = () => {
	isConfirmingEnd = false;
	leavingByBack = false;
	if (leaveElement?.open) leaveElement.close();
};

const showGameMenu = () => {
	const catalogue =
		isReviewing || isSetupReview()
			? `${HOME_PAGE}?${parameterNames.screen}=${PAGE_SCREEN.setup}`
			: HOME_PAGE;
	writeCurrentVisitAddress(
		{ [ENDED_VISIT]: isGameStorageUnavailable() },
		catalogue,
	);
	writePageReload();
};

const buildPauseCover = (tablePosition) => {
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
		const cover = findCoverReason(tablePosition);
		if (cover === COVER_REASON_SLEEP) {
			reason = COVER_SLEPT;
		} else {
			if (cover === COVER_REASON_AWAY) {
				reason = COVER_REASON_AWAY;
			} else {
				reason = backCover || COVER_PAUSED;
			}
		}
	}
	return { returnedFromRules, covered, confirmation, reason };
};

export const bindPause = ({
	applyPlayWake: applyPlayWakeInput,
	isSetupReview: isSetupReviewInput,
	isGameStorageUnavailable: isGameStorageUnavailableInput,
}) => {
	applyPlayWake = applyPlayWakeInput;
	isSetupReview = isSetupReviewInput;
	isGameStorageUnavailable = isGameStorageUnavailableInput;
};

export const showRulesFromTable = async (linkAddress) => {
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
};

export const startAfterRules = async () => {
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
};

export const applyPlayHistoryGuard = () => {
	const state = readVisitState();
	if (state?.[TABLE_HISTORY] === AT_TABLE || readVisitCount() < 2) return;
	writeCurrentVisit({ ...state, [TABLE_HISTORY]: BEFORE_TABLE });
	writeNewVisit({ ...state, [TABLE_HISTORY]: AT_TABLE });
};

export const startEndedTableDeparture = () => {
	if (readVisitState()?.[TABLE_HISTORY] !== AT_TABLE) return showGameMenu();
	if (leavingByBack) {
		writeVisitOffset(PREVIOUS_PAGE_OFFSET);
		return;
	}
	returningToMenu = true;
	writePreviousVisit();
};

export const applyBackCover = (cover) => {
	backCover = cover;
};

const startPausePeek = () => {
	owlPeek = schedulePageTask(
		() => showPauseOwl("peek"),
		calculateOwlPeekDelay(
			pauseRandom,
			readMilliseconds("--pause-peek-first"),
			readMilliseconds("--pause-peek-last"),
		),
	);
};

const showPauseOwl = (mood) => {
	stopPauseOwl();
	const art = readPauseArt(pauseCover, findElement);
	const lines = gameData.owlBoardLines[`pause.${mood}`];
	const index = selectNextOwlLine(lines, pauseLines[mood], pauseRandom);
	pauseLines[mood] = index;
	paintPauseOwl({ art, findElement, mood, line: lines[index] });
	writeSoundCue(SOUND_CRITTER);
	if (mood === "peek") {
		paintPauseEye(art, otherPeekEye);
		otherPeekEye = !otherPeekEye;
		startPausePeek();
	}
	owlSleep = schedulePageTask(
		() => {
			hidePauseOwl();
			if (mood === "wake") startPausePeek();
		},
		mood === "wake"
			? gameData.pauseOwlLookMilliseconds
			: readMilliseconds("--pause-lid-open") +
					readMilliseconds("--pause-peek-hold"),
	);
};

const showPauseCover = (reason, seed) => {
	let message;
	if (reason === COVER_BACK) {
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
		pauseRandom = buildSeededRandom(calculateMixedSeed(seed, OWL_SEED_OFFSET));
		pauseLines.peek = pauseLines.wake = -1;
		otherPeekEye = Boolean(seed % 2);
	}
	startPausePeek();
	applyQuietFocus(readPauseHeading(pageDocument));
};

export const bindPauseCover = () => {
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
};

export const applyGameCover = (on, why) => {
	hideEndConfirmation();
	paintTableCover(table, on ? why : "");
	if (on) paintEndControl(pauseCover, findElement, true);
	paintLanternPressed(on);
	applyTableHold();
	if (on) showPauseCover(why, playing.table.seed);
	else hidePauseCover();
};

// biome-ignore lint/suspicious/useAwait: async keeps a synchronous throw or return as a rejection or fulfilment, as the real asynchronous API does
export const applyPlayCover = async (tablePosition, action) => {
	if (action === ACTION_VISIBLE) backCover = COVER_BACK;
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
		isTableLost || !isEndGameAvailable(),
	);
	const resolveCoverReason = () => {
		if (confirmation) {
			return ACTION_ABANDON;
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
			const variants = gameData.shared.owlVariants;
			const prompt = buildPrompt({
				tablePosition,
				key: "cover.leave",
				variants,
			});
			// the first action takes the focus quietly after a pointer or Back, with its ring only for the keyboard
			paintLeaveOwl(
				readLeaveOwl(pageDocument),
				variants[prompt.key][prompt.index],
			);
			leaveElement.showModal();
			applyFocusReturn(readLeaveAction(leaveElement));
		}
	} else if (covered && !returnedFromRules)
		showPauseCover(reason, tablePosition.seed);
	else hidePauseCover();
	applyPlayWake();
};

export const showEndConfirmation = (byBack = false) => {
	if (isTableLost || playing.table.endReason) return;
	const covers = playing.table.covers;
	if (covers.length && !isEndGameAvailable()) return;
	if (isConfirmingEnd) {
		if (byBack) leavingByBack = true;
		return;
	}
	isConfirmingEnd = true;
	leavingByBack = byBack;
	applyStoredEndingFocus(readEndControl(pageDocument));
	if (covers.length) return applyPlayCover(playing.table);
	return applyPlayIntent(ACTION_PAUSE);
};

export const startPause = () => {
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
};

export const bindPauseOwlKeyAction = () => {
	bindKeyAction("wakePauseOwl", (event) => {
		if (!isPauseShown || event.repeat || readInteractiveTarget(event)) return;
		showPauseOwl("wake");
		event.preventDefault();
	});
};
