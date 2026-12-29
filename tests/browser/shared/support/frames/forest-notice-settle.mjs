import { sleep } from "../browser-session.mjs";

const FOREST_NOTICE_SETTLE_LIMIT = 10000;

const FRAME_READY_POLL = 30;

// The replacement notice opens a real table; its card flights must have arrived before capture.
export const isForestReplacementFrameReady = () =>
	document.querySelector("main[data-screen=play] #table:not([data-moving])") !==
		null &&
	!document.documentElement.hasAttribute("data-opening-table") &&
	document.querySelector(".dealing-card") === null &&
	document.querySelector(".page-notice:popover-open") !== null &&
	!document
		.getAnimations()
		.some(
			(animation) =>
				(animation.playState === "running" || animation.pending) &&
				["translate", "rotate"].includes(animation.transitionProperty) &&
				animation.effect?.target?.matches(".seat .hand > li"),
		);

export const forestNoticeFrameAddress = (url) => {
	if (
		!url.pathname.endsWith("/cloudforest/index.html") ||
		url.searchParams.get("notice") !== "progress-lost"
	)
		return false;
	if (!url.searchParams.has("seed")) url.searchParams.set("seed", "42");
	return true;
};

export const waitForForestNoticeFrame = async (page) => {
	const deadline = performance.now() + FOREST_NOTICE_SETTLE_LIMIT;
	while (performance.now() < deadline) {
		if (await page.js(`(${isForestReplacementFrameReady})()`)) {
			await sleep(FRAME_READY_POLL);
			if (await page.js(`(${isForestReplacementFrameReady})()`)) return true;
		}
		await sleep(FRAME_READY_POLL);
	}
	return false;
};
