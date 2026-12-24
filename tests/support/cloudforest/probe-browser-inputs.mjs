import {
	observeViewportResize,
	prefersReducedMotion,
	readViewportHeight,
} from "../../../src/shared/adapters/screen.mjs";
import { readBoardViews } from "../../../src/cloudforest/features/table/adapters/board-script.mjs";
import { readPreferenceOrigin } from "../../../src/cloudforest/features/setup/adapters/preference-origin.mjs";
import {
	cancelPageTask,
	clearPageInterval,
	isPageHidden,
	reloadPage,
	schedulePageInterval,
	schedulePageFrame,
	schedulePageTask,
	scrollToPageTop,
	readPageSelection,
} from "../../../src/cloudforest/adapters/page-lifecycle.mjs";
import {
	backOneVisit,
	buildCurrentAddress,
	goToVisit,
	navigatePage,
	observeHistory,
	pushVisit,
	readAddressFragment,
	readVisitCount,
	readVisitState,
	replaceVisit,
	replaceVisitAddress,
} from "../../../src/cloudforest/adapters/page-history.mjs";
import {
	observeReleasedWakeLock,
	requestScreenWakeLock,
} from "../../../src/cloudforest/features/table/adapters/play-page.mjs";
import {
	observePlayPage,
	readWakeLock,
} from "../../../src/cloudforest/features/table/adapters/play-page.mjs";
import {
	newTableId,
	randomTableSeed,
	readPlayClock,
} from "../../../src/cloudforest/features/table/adapters/table-source.mjs";
import { observeGroupEntrance } from "../../../src/cloudforest/features/setup/adapters/entrance-observer.mjs";
import { readSetupSeed } from "../../../src/cloudforest/features/setup/adapters/setup-seed.mjs";

export const readBrowserInputs = (sandbox) => ({
	readPreferenceOrigin: (reviewSetup) =>
		readPreferenceOrigin(reviewSetup, sandbox.window),
	observeViewportResize: (listener) =>
		observeViewportResize(listener, sandbox.window),
	readReducedMotion: () =>
		prefersReducedMotion(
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
	cancelPageTask: (task) => cancelPageTask(task, sandbox.window),
	reloadPage: () => reloadPage(sandbox.location),
	backOneVisit: () => backOneVisit(sandbox.window),
	buildCurrentAddress: (query) => buildCurrentAddress(query, sandbox.location),
	goToVisit: (offset) => goToVisit(offset, sandbox.window),
	navigatePage: (address) => navigatePage(address, sandbox.location),
	observeHistory: (onReturn) => observeHistory(onReturn, sandbox.window),
	pushVisit: (state) => pushVisit(state, sandbox.window),
	readAddressFragment: () => readAddressFragment(sandbox.window),
	readVisitCount: () => readVisitCount(sandbox.window),
	readVisitState: () => readVisitState(sandbox.window),
	replaceVisit: (state) => replaceVisit(state, sandbox.window),
	replaceVisitAddress: (state, address) =>
		replaceVisitAddress(state, address, sandbox.window),
	readPageSelection: () => readPageSelection(sandbox.window),
	newTableId: () => newTableId(sandbox.crypto),
	randomTableSeed: () => randomTableSeed(sandbox.crypto),
	readSetupSeed: () => readSetupSeed(sandbox.crypto),
	readPlayClock: () => readPlayClock(sandbox.performance),
	observeReleasedWakeLock,
	requestScreenWakeLock,
	observePlayPage: (page, handlers) =>
		observePlayPage(page, handlers, sandbox.window),
	readWakeLock: () => readWakeLock(sandbox.navigator),
	scrollToPageTop: () => scrollToPageTop(sandbox.window),
	isPageHidden,
	observeGroupEntrance: (groups, onEntrance) =>
		observeGroupEntrance(groups, onEntrance, sandbox.window),
});
