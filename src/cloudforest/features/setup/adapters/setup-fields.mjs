import { findElement, selectElements } from "../../../adapters/board-page.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";
import {
	CAPTION_SWITCH,
	DRAW_ANIMAL_IMAGE,
	FIELD_MARK,
	NAME_INPUT,
	PLAYER_ROWS,
} from "../consts/setup-markup.mjs";
import { readStartButton } from "./area-controls.mjs";

export const readSetupPlayers = (dialog, count) => {
	const rows = selectElements(PLAYER_ROWS, dialog);
	return {
		animals: rows
			.slice(0, count)
			.map((row) => findElement(DRAW_ANIMAL_IMAGE, row).dataset.animal),
		names: rows.map((row) => findElement(NAME_INPUT, row).value),
		readDefaultName: (slot) => findElement(NAME_INPUT, rows[slot]).placeholder,
	};
};

export const readCaptionChoice = (dialog) =>
	findElement(CAPTION_SWITCH, dialog).checked;

export const bindStartPress = (page, onPress) => {
	readStartButton(page).addEventListener("click", onPress);
};

export const readNameSuggestions = (dialog) =>
	selectElements(NAME_INPUT, dialog).map((field) => field.placeholder);

export const readAreaName = (chips, area) =>
	chips.find((chip) => chip.dataset.area === area)?.querySelector(FIELD_MARK)
		?.textContent;

export const readAreaNames = (chips) =>
	Object.fromEntries(
		chips
			.filter((chip) => chip.dataset.area !== ALL_AREAS)
			.map((chip) => [
				chip.dataset.area,
				findElement(FIELD_MARK, chip).textContent,
			]),
	);
