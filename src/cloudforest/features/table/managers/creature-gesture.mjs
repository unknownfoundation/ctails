// A creature plays its own drawing's CSS animation.
export function startCreatureMove(
	creature,
	findElement,
	Animation = globalThis.CSSAnimation,
) {
	creature.classList.add("act");
	const drawing = findElement(
		creature.classList.contains("c-hedgehog") ? ".h-ball" : ".c-body",
		creature,
	);
	return drawing
		.getAnimations()
		.find((animation) => animation instanceof Animation);
}

export const stopCreatureMove = (creature) => creature.classList.remove("act");
