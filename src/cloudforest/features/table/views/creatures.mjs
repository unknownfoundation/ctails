// The creatures on the stump carry their own drawing and pointer target.
import { T } from "../../../pages/locales.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import {
	CREATURE_HEDGEHOG,
	CREATURE_MUSHROOM,
} from "../../../engine/game-vocabulary.mjs";

const CREATURE_MUSHROOMS = "mushrooms";

// Crop the family cloud to its own bounding box so the creature stands over its centre.
const CLOUD_VIEW_BOX = "8 14 48 34";

export const renderTableOwl = () =>
	`<button class="critter c-owl" data-animated-press type="button" aria-label="${T("cover.owl")}">${drawing("owl")}</button>`;

export default () => `  <button class="critter c-${CREATURE_HEDGEHOG}" data-animated-press type="button" tabindex="-1" aria-hidden="true"><svg class="hog-cloud" viewBox="${CLOUD_VIEW_BOX}" aria-hidden="true"><use href="#fc"/></svg>${drawing(CREATURE_HEDGEHOG)}</button>
  <button class="critter c-${CREATURE_MUSHROOM}" data-animated-press type="button" tabindex="-1" aria-hidden="true">${drawing(CREATURE_MUSHROOMS)}</button>

`;
