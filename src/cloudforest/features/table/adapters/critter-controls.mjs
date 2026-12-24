import {
	CRITTER_HEDGEHOG,
	CRITTER_OWL,
} from "../../../consts/game-vocabulary.mjs";
import {
	ACTING_CRITTER_CLASS,
	CRITTER_CLASS_PREFIX,
	CRITTER_SELECTOR,
	CRITTER_SELECTOR_PREFIX,
	TABLE_SPEECH_CLASS,
} from "../consts/table-markup.mjs";

export const isCritterMoving = (critter) =>
	critter.classList.contains(ACTING_CRITTER_CLASS);

export const isOwlCritter = (critter) =>
	critter.classList.contains(CRITTER_CLASS_PREFIX + CRITTER_OWL);

export const bindCritterPressListeners = (table, selectElements, onPress) => {
	for (const critter of selectElements(CRITTER_SELECTOR, table)) {
		critter.addEventListener("click", () => onPress(critter));
	}
};

export const readTableCritter = (table, findElement, critter) =>
	findElement(CRITTER_SELECTOR_PREFIX + critter, table);

export const readOwlSpeech = (table, findElement) =>
	findElement(`.${TABLE_SPEECH_CLASS}`, table);

export const readCritterAnimation = (critter, findElement, Animation) => {
	const drawing = findElement(
		critter.classList.contains(CRITTER_CLASS_PREFIX + CRITTER_HEDGEHOG)
			? ".hedgehog-ball"
			: ".critter-body",
		critter,
	);
	return drawing
		.getAnimations()
		.find((animation) => animation instanceof Animation);
};
