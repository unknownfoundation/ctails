// A critter finishes its gesture before accepting another press.

import {
	findElement,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import { SOUND_CRITTER } from "../../../consts/game-vocabulary.mjs";
import {
	bindCritterPressListeners,
	isCritterMoving,
	isOwlCritter,
} from "../adapters/critter-controls.mjs";
import {
	startCritterAnimation,
	stopCritterAnimation,
} from "./critter-gesture.mjs";

let showTableSpeech;

export const bindCritterMotion = ({
	showTableSpeech: showTableSpeechInput,
}) => {
	showTableSpeech = showTableSpeechInput;
};

export const startCritterPress = (critter) => {
	if (isCritterMoving(critter)) return false;
	const movement = startCritterAnimation(critter, findElement);
	const stopCritterMotion = () => stopCritterAnimation(critter);
	if (movement) movement.finished.then(stopCritterMotion, stopCritterMotion);
	else stopCritterMotion();
	return true;
};

export const bindCritters = () => {
	bindCritterPressListeners(table, selectElements, (critter) => {
		if (!startCritterPress(critter)) return;
		if (isOwlCritter(critter)) showTableSpeech();
		else writeSoundCue(SOUND_CRITTER);
	});
};
