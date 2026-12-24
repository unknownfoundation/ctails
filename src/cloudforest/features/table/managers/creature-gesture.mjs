// A creature plays its own drawing's CSS animation.
import { CREATURE_CLASS_PREFIX } from "../consts/table-markup.mjs";
import { CREATURE_HEDGEHOG } from "../../../consts/game-vocabulary.mjs";
export function startCreatureAnimation(
	creature,
	findElement,
	Animation = globalThis.CSSAnimation,
) {
	creature.classList.add("act");
	const drawing = findElement(
		creature.classList.contains(CREATURE_CLASS_PREFIX + CREATURE_HEDGEHOG)
			? ".h-ball"
			: ".c-body",
		creature,
	);
	return drawing
		.getAnimations()
		.find((animation) => animation instanceof Animation);
}

export const stopCreatureAnimation = (creature) =>
	creature.classList.remove("act");
