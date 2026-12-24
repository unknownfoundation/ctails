// The table only accepts a creature press when its drawing is idle.
import { CRITTER } from "../consts/table-markup.mjs";
export const isCreatureMoving = (creature) =>
	creature.classList.contains("act");

export const isOwlCreature = (creature) => creature.classList.contains("c-owl");

export function writeCreaturePressListeners(table, $$, onPress) {
	$$(CRITTER, table).forEach((creature) => {
		creature.addEventListener("click", () => onPress(creature));
	});
}
