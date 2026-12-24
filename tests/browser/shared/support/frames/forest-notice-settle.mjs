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
		url.searchParams.get("notice") !== "1"
	)
		return false;
	if (!url.searchParams.has("seed")) url.searchParams.set("seed", "42");
	return true;
};
