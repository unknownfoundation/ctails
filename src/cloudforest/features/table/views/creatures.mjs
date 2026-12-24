// The creatures on the stump carry their own drawing and pointer target.
import { CREATURE_CLASS_PREFIX } from "../consts/table-markup.mjs";
import {
	CREATURE_HEDGEHOG,
	CREATURE_MUSHROOM,
	CREATURE_OWL,
} from "../../../consts/game-vocabulary.mjs";

const CREATURE_MUSHROOMS = "mushrooms";

// Crop the family cloud to its own bounding box so the creature stands over its centre.
const CLOUD_VIEW_BOX = "8 14 48 34";

export const renderTableOwl = ({ renderWord, drawing }) =>
	`<button class="critter ${CREATURE_CLASS_PREFIX}${CREATURE_OWL}" data-animated-press type="button" aria-label="${renderWord("cover.owl")}">${drawing("owl")}</button>`;

export const renderCreatures = ({
	drawing,
}) => `  <button class="critter ${CREATURE_CLASS_PREFIX}${CREATURE_HEDGEHOG}" data-animated-press type="button" tabindex="-1" aria-hidden="true"><svg class="hedgehog-cloud" viewBox="${CLOUD_VIEW_BOX}" aria-hidden="true"><use href="#family-cloud"/></svg>${drawing(CREATURE_HEDGEHOG)}</button>
  <button class="critter ${CREATURE_CLASS_PREFIX}${CREATURE_MUSHROOM}" data-animated-press type="button" tabindex="-1" aria-hidden="true">${drawing(CREATURE_MUSHROOMS)}</button>

`;
