import { readSiteSoundSwitch } from "../../../src/shared/sound/sound-preference.mjs";
import {
	bindViewportResize,
	readViewportHeight,
} from "../../../src/shared/adapters/screen.mjs";
import {
	readReducedMotion,
	startMotionAnimation,
} from "../../../src/shared/motion/motion.mjs";
import { readBoardViews } from "../../../src/cloudforest/features/table/adapters/board-script.mjs";
import { readPreferenceOrigin } from "../../../src/cloudforest/features/setup/adapters/preference-origin.mjs";
import {
	clearPageTask,
	clearPageInterval,
	isPageHidden,
	writePageReload,
	schedulePageInterval,
	schedulePageFrame,
	schedulePageTask,
	scrollToPageTop,
	readPageSelection,
} from "../../../src/cloudforest/adapters/page-lifecycle.mjs";
import {
	writePreviousVisit,
	buildCurrentAddress,
	writeVisitOffset,
	writePageAddress,
	bindHistoryReturn,
	writeNewVisit,
	readAddressFragment,
	readVisitCount,
	readVisitState,
	writeCurrentVisit,
	writeCurrentVisitAddress,
} from "../../../src/cloudforest/adapters/page-history.mjs";
import {
	bindReleasedWakeLock,
	loadScreenWakeLock,
} from "../../../src/cloudforest/features/table/adapters/play-page.mjs";
import {
	bindPlayPage,
	readWakeLock,
} from "../../../src/cloudforest/features/table/adapters/play-page.mjs";
import {
	buildTableId,
	buildRandomTableSeed,
	readPlayClock,
} from "../../../src/cloudforest/features/table/adapters/table-source.mjs";
import { bindGroupEntrance } from "../../../src/cloudforest/features/setup/adapters/entrance-observer.mjs";
import { readSetupSeed } from "../../../src/cloudforest/features/setup/adapters/setup-seed.mjs";

const motionView = (sandbox) => ({
	document: { documentElement: {} },
	getComputedStyle: () => ({
		getPropertyValue: () =>
			sandbox.window?.matchMedia?.("(prefers-reduced-motion: reduce)").matches
				? "reduce"
				: "full",
	}),
});

export const readBrowserInputs = (sandbox) => ({
	readSiteSoundSwitch,
	readPreferenceOrigin: (isSetupReviewActive) =>
		readPreferenceOrigin(isSetupReviewActive, sandbox.window),
	bindViewportResize: (listener) =>
		bindViewportResize(listener, sandbox.window),
	readReducedMotion: () => readReducedMotion(motionView(sandbox)),
	startMotionAnimation: ({ element, frames, timing }) =>
		startMotionAnimation({
			element,
			frames,
			timing,
			view: motionView(sandbox),
		}),
	readViewportHeight: () => readViewportHeight(sandbox.window),
	readScreenClass: () => sandbox.root?.dataset.screenClass,
	readBoardViews: () => readBoardViews(sandbox.window),
	schedulePageInterval: (tick, delay) =>
		schedulePageInterval(tick, delay, sandbox.window),
	clearPageInterval: (interval) => clearPageInterval(interval, sandbox.window),
	schedulePageTask: (task, delay) =>
		schedulePageTask(task, delay, sandbox.window),
	schedulePageFrame: (draw) =>
		sandbox.requestAnimationFrame
			? sandbox.requestAnimationFrame(draw)
			: schedulePageFrame(draw, sandbox.window),
	clearPageTask: (task) => clearPageTask(task, sandbox.window),
	writePageReload: () => writePageReload(sandbox.location),
	writePreviousVisit: () => writePreviousVisit(sandbox.window),
	buildCurrentAddress: (query) => buildCurrentAddress(query, sandbox.location),
	writeVisitOffset: (offset) => writeVisitOffset(offset, sandbox.window),
	writePageAddress: (address) => writePageAddress(address, sandbox.location),
	bindHistoryReturn: (onReturn) => bindHistoryReturn(onReturn, sandbox.window),
	writeNewVisit: (state) => writeNewVisit(state, sandbox.window),
	readAddressFragment: () => readAddressFragment(sandbox.window),
	readVisitCount: () => readVisitCount(sandbox.window),
	readVisitState: () => readVisitState(sandbox.window),
	writeCurrentVisit: (state) => writeCurrentVisit(state, sandbox.window),
	writeCurrentVisitAddress: (state, address) =>
		writeCurrentVisitAddress(state, address, sandbox.window),
	readPageSelection: () => readPageSelection(sandbox.window),
	buildTableId: () => buildTableId(sandbox.crypto),
	buildRandomTableSeed: () => buildRandomTableSeed(sandbox.crypto),
	readSetupSeed: () => readSetupSeed(sandbox.crypto),
	readPlayClock: () => readPlayClock(sandbox.performance),
	bindReleasedWakeLock,
	loadScreenWakeLock,
	bindPlayPage: (page, handlers) =>
		bindPlayPage(page, handlers, sandbox.window),
	readWakeLock: () => readWakeLock(sandbox.navigator),
	scrollToPageTop: () => scrollToPageTop(sandbox.window),
	isPageHidden,
	bindGroupEntrance: (groups, onEntrance) =>
		bindGroupEntrance(groups, onEntrance, sandbox.window),
});
