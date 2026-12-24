// The critters on the stump carry their own drawing and pointer target.

import {
	CRITTER_HEDGEHOG,
	CRITTER_MUSHROOM,
	CRITTER_OWL,
} from "../../../consts/game-vocabulary.mjs";
import {
	ACTING_CRITTER_CLASS,
	CRITTER_CLASS_PREFIX,
	CRITTER_CLASS,
} from "../consts/table-markup.mjs";

const CRITTER_MUSHROOMS = "mushrooms";

// Crop the family cloud to its own bounding box so the critter stands over its centre.
const CLOUD_VIEW_BOX = "8 14 48 34";

export const renderTableOwl = ({ renderWord, renderDrawing }) =>
	`<button class="${CRITTER_CLASS} ${CRITTER_CLASS_PREFIX}${CRITTER_OWL}" data-animated-press type="button" aria-label="${renderWord("cover.owl")}">${renderDrawing("owl")}</button>`;

export const renderCritters = ({
	renderDrawing,
}) => `  <button class="${CRITTER_CLASS} ${CRITTER_CLASS_PREFIX}${CRITTER_HEDGEHOG}" data-animated-press type="button" tabindex="-1" aria-hidden="true"><svg class="hedgehog-cloud" viewBox="${CLOUD_VIEW_BOX}" aria-hidden="true"><use href="#family-cloud"/></svg>${renderDrawing(CRITTER_HEDGEHOG)}</button>
  <button class="${CRITTER_CLASS} ${CRITTER_CLASS_PREFIX}${CRITTER_MUSHROOM}" data-animated-press type="button" tabindex="-1" aria-hidden="true">${renderDrawing(CRITTER_MUSHROOMS)}</button>

`;

export const paintCritterGesture = (critter, active) => {
	if (active) critter.classList.add(ACTING_CRITTER_CLASS);
	else critter.classList.remove(ACTING_CRITTER_CLASS);
};
