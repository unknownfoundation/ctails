// The table only accepts a creature press when its drawing is idle.
import { CREATURE_SELECTOR } from "../consts/table-markup.mjs";
export const isCreatureMoving = (creature) =>
	creature.classList.contains("act");

export const isOwlCreature = (creature) => creature.classList.contains("c-owl");

export function writeCreaturePressListeners(table, selectElements, onPress) {
	selectElements(CREATURE_SELECTOR, table).forEach((creature) => {
		creature.addEventListener("click", () => onPress(creature));
	});
}
