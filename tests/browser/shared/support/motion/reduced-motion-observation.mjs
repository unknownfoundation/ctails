export const movingAnimations = () =>
	document
		.getAnimations()
		.filter((animation) => {
			if (!animation.pending && animation.playState !== "running") return false;
			const effect = animation.effect;
			if (!effect) return false;
			const { activeDuration } = effect.getComputedTiming();
			if (activeDuration === 0) return false;
			if (effect.getTiming().iterations > 1) return true;
			const frames = effect.getKeyframes();
			const metadata = [
				"offset",
				"computedOffset",
				"easing",
				"composite",
				"opacity",
				"visibility",
			];
			const fields = [...new Set(frames.flatMap(Object.keys))].filter(
				(field) => !metadata.includes(field),
			);
			return fields.some(
				(field) =>
					frames.length === 1 ||
					frames.some((frame) => frame[field] !== frames[0][field]),
			);
		})
		.map(
			(animation) =>
				animation.animationName ||
				animation.transitionProperty ||
				"element animation",
		);

export const observeReducedMotion = async (page) => {
	const before = await page.evaluate(movingAnimations);
	// A finite fade may continue while the settled view is already usable.
	await page.evaluate(
		() =>
			new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			),
	);
	return { before, after: await page.evaluate(movingAnimations) };
};
