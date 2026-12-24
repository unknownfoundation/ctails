import {
	bindViewportResize,
	hasReducedMotionPreference,
	readViewportHeight,
} from "../../../src/shared/adapters/screen.mjs";
import { readBoardViews } from "../../../src/cloudforest/features/table/adapters/board-script.mjs";
import { readPreferenceOrigin } from "../../../src/cloudforest/features/setup/adapters/preference-origin.mjs";
import {
	stopPageTask,
	clearPageInterval,
	isPageHidden,
	startPageReload,
	schedulePageInterval,
	schedulePageFrame,
	schedulePageTask,
	scrollToPageTop,
	readPageSelection,
} from "../../../src/cloudforest/adapters/page-lifecycle.mjs";
import {
	applyPreviousVisit,
	buildCurrentAddress,
	applyVisitOffset,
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

export const readBrowserInputs = (sandbox) => ({
	readPreferenceOrigin: (reviewSetup) =>
		readPreferenceOrigin(reviewSetup, sandbox.window),
	bindViewportResize: (listener) =>
		bindViewportResize(listener, sandbox.window),
	readReducedMotion: () =>
		hasReducedMotionPreference(
			sandbox.readToken("--q-reduced-motion"),
			sandbox.window,
		),
	readViewportHeight: () => readViewportHeight(sandbox.window),
	readPageViewportClass: () => sandbox.root?.dataset.screenClass,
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
	stopPageTask: (task) => stopPageTask(task, sandbox.window),
	startPageReload: () => startPageReload(sandbox.location),
	applyPreviousVisit: () => applyPreviousVisit(sandbox.window),
	buildCurrentAddress: (query) => buildCurrentAddress(query, sandbox.location),
	applyVisitOffset: (offset) => applyVisitOffset(offset, sandbox.window),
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
