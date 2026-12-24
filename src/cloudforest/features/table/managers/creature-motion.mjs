// A creature finishes its gesture before accepting another press.
import { $, $$, table } from "../../../board-page.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { startCreatureMove, stopCreatureMove } from "./creature-gesture.mjs";
import {
	writeCreaturePressListeners,
	isCreatureMoving,
	isOwlCreature,
} from "../adapters/creature-controls.mjs";

let showTableSpeech;

export function connectCreatureMotion({
	showTableSpeech: showTableSpeechInput,
}) {
	showTableSpeech = showTableSpeechInput;
}

export function poke(creature) {
	if (isCreatureMoving(creature)) return false;
	const movement = startCreatureMove(creature, $);
	const finish = () => stopCreatureMove(creature);
	if (movement) movement.finished.then(finish, finish);
	else finish();
	return true;
}
export function bindCreatures() {
	writeCreaturePressListeners(table, $$, (creature) => {
		if (!poke(creature)) return;
		if (isOwlCreature(creature)) showTableSpeech();
		else if (soundOn) play("critter");
	});
}
