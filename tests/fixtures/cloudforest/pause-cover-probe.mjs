// The pause manager on doubles: every effect it reaches is recorded in one log, in the order it happens.
import * as vocabulary from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import {
	calculateOwlPeekDelay,
	OWL_SEED_OFFSET,
} from "../../../src/cloudforest/features/table/engine/owl.mjs";
import { selectNextOwlLine } from "../../../src/cloudforest/engine/owl-prompt.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";

export const OWL_WAKE_LINES = ["wake one", "wake two", "wake three"];
const PEEK_LINES = ["peek one", "peek two"];
export const OWL_LOOK_MS = 900;
export const WAKES = 12;

export const probePauseCover = ({ isSoundOn = false } = {}) => {
	const log = [];
	const tasks = [];
	const handlers = {};
	const noop = () => undefined;
	const cover = { name: "cover" };
	const sandbox = {
		...vocabulary,
		ABANDON: "abandon",
		OWL_SEED_OFFSET,
		selectNextOwlLine,
		calculateOwlPeekDelay,
		buildSeededRandom,
		playing: { table: { seed: 4, tableId: "t1" }, actions: () => [] },
		isTableLost: false,
		reviewing: false,
		table: { name: "table" },
		pageDocument: {},
		findElement: noop,
		familyKeyboardBindings: [],
		parameterNames: {},
		RULES_DEPARTURE: "forestRulesTable",
		ENDED_VISIT: "ended",
		RULES_TABLE_FRAGMENT: "rules-table",
		soundOn: isSoundOn,
		gameData: {
			shared: { owlVariants: { "cover.leave": ["End game?"] } },
			owlBoardLines: { "pause.wake": OWL_WAKE_LINES, "pause.peek": PEEK_LINES },
			pauseOwlLookMilliseconds: OWL_LOOK_MS,
		},
		readMilliseconds: (name) =>
			({ "--pause-peek-first": 1000, "--pause-peek-last": 3000 })[name] ?? 100,
		readPauseCoverControls: () => ({ cover, leave: { open: false } }),
		bindPauseCoverListeners: (_cover, _leave, bound) =>
			Object.assign(handlers, bound),
		readLeaveAction: noop,
		readLeaveOwl: noop,
		readInteractiveTarget: noop,
		isLeaveShowing: () => false,
		readEndControl: noop,
		readPauseArt: () => ({ name: "art" }),
		readPauseHeading: () => ({ name: "heading" }),
		readPauseOwl: noop,
		paintLeaveOwl: noop,
		paintClearedPauseOwl: () => log.push(["owl cleared"]),
		paintPauseEye: (_art, other) => log.push(["eye", other]),
		paintPauseOwl: ({ mood, line }) => log.push(["owl", mood, line]),
		paintPauseReason: ({ message }) => log.push(["reason", message]),
		paintPauseWindow: (_table, _cover, on) => log.push(["window", on]),
		paintEndControl: noop,
		paintTableCover: (_table, reason) => log.push(["cover", reason]),
		paintLanternPressed: (on) => log.push(["lantern", on]),
		applyTableHold: noop,
		applyPlayWake: noop,
		applyStoredEndingFocus: noop,
		applyFocusReturn: noop,
		applyPlayIntent: noop,
		startPlayingAgain: noop,
		formatWord: String,
		focusQuiet: (heading) => log.push(["focus", heading.name]),
		writeQuietRulesReturn: noop,
		play: (name) => log.push(["played", name]),
		bindKeyAction: noop,
		bindKeyboardInput: noop,
		hasKeyModifier: noop,
		bindHistoryReturn: noop,
		readVisitState: () => ({}),
		readVisitCount: () => 1,
		writeCurrentVisit: noop,
		writePageAddress: noop,
		writeNewVisit: noop,
		writePreviousVisit: noop,
		writeVisitOffset: noop,
		writeCurrentVisitAddress: noop,
		writePageReload: noop,
		isPageHidden: () => false,
		clearPageTask: (id) => log.push(["task cleared", id]),
		schedulePageTask: (callback, milliseconds) => {
			tasks.push({ callback, milliseconds });
			return tasks.length;
		},
	};
	const pause = runForestModules({
		paths: ["features/table/managers/pause.mjs"],
		source:
			"bindPauseCover(); ({ paintPlayCover, paintGameCover, applyBackCover })",
		sandbox,
		options: { skipInitializers: ["features/table/managers/pause.mjs"] },
	});
	return { pause, log, tasks, handlers, playing: sandbox.playing };
};
