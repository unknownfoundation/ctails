// Wait for the settled date and scroll position of a Sunset arrival.
export const settleSunsetFrame = async (limit) => {
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	await document.fonts.ready;
	const deadline = performance.now() + limit;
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
		// Finishing the entrance can start the date walk on the following frame.
		settledFrames = ready && !moving ? settledFrames + 1 : 0;
	}
	if (settledFrames < 2) return false;

	// The registered arrival aligns the open row to its scroll margin. Opening the card moves
	// that margin's content after the initial scroll, so align the same row once layout is final.
	const target = location.hash ? document.querySelector(".row.is-open") : null;
	if (location.hash && !target) return false;
	target?.scrollIntoView({ block: "start", behavior: "instant" });
	await frame();
	await frame();
	return true;
};
