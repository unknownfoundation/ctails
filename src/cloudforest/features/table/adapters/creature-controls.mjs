// The table only accepts a creature press when its drawing is idle.
import {
	CREATURE_CLASS_PREFIX,
	CREATURE_SELECTOR,
} from "../consts/table-markup.mjs";
import { CREATURE_OWL } from "../../../consts/game-vocabulary.mjs";
export const isCreatureMoving = (creature) =>
	creature.classList.contains("acting");

export const isOwlCreature = (creature) =>
	creature.classList.contains(CREATURE_CLASS_PREFIX + CREATURE_OWL);

export function bindCreaturePressListeners(table, selectElements, onPress) {
	for (const creature of selectElements(CREATURE_SELECTOR, table)) {
		creature.addEventListener("click", () => onPress(creature));
	}
}
