// Wait for the settled date and scroll position of a Sunset arrival.
export const settleSunsetFrame = async (limit, alignArrival = true) => {
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	await document.fonts.ready;
	const deadline = performance.now() + limit;
	const settled = async () => {
		let settledFrames = 0;
		while (settledFrames < 2 && performance.now() < deadline) {
			await frame();
			const root = document.documentElement;
			const ready =
				root.classList.contains("is-live") &&
				root.classList.contains("is-entered");
			const moving = document
				.getAnimations()
				.some(
					(animation) =>
						animation.playState === "running" &&
						Number.isFinite(animation.effect.getComputedTiming().endTime),
				);
			// Finishing the entrance or scrolling a drawing into view can start its next animation.
			settledFrames = ready && !moving ? settledFrames + 1 : 0;
		}
		return settledFrames === 2;
	};
	if (!(await settled())) return false;
	if (!alignArrival) return true;

	// The registered arrival aligns the open row to its scroll margin. Opening the card moves
	// that margin's content after the initial scroll, so align the same row once layout is final.
	const target = location.hash ? document.querySelector(".row.is-open") : null;
	if (location.hash && !target) return false;
	target?.scrollIntoView({ block: "start", behavior: "instant" });
	return settled();
};
