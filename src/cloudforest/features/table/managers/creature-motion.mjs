// A creature finishes its gesture before accepting another press.
import { findElement, selectElements, table } from "../../../board-page.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import {
	startCreatureAnimation,
	stopCreatureAnimation,
} from "./creature-gesture.mjs";
import {
	bindCreaturePressListeners,
	isCreatureMoving,
	isOwlCreature,
} from "../adapters/creature-controls.mjs";

let showTableSpeech;

export function bindCreatureMotion({ showTableSpeech: showTableSpeechInput }) {
	showTableSpeech = showTableSpeechInput;
}

export function startCreaturePress(creature) {
	if (isCreatureMoving(creature)) return false;
	const movement = startCreatureAnimation(creature, findElement);
	const stopCreatureMotion = () => stopCreatureAnimation(creature);
	if (movement) movement.finished.then(stopCreatureMotion, stopCreatureMotion);
	else stopCreatureMotion();
	return true;
}
export function bindCreatures() {
	bindCreaturePressListeners(table, selectElements, (creature) => {
		if (!startCreaturePress(creature)) return;
		if (isOwlCreature(creature)) showTableSpeech();
		else if (soundOn) play("critter");
	});
}
