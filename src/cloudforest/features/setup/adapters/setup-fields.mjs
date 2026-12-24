import { $, $$ } from "../../../board-page.mjs";
import {
	CAPTION_SWITCH,
	DRAW_ANIMAL_IMAGE,
	FIELD_MARK,
	NAME_INPUT,
	PLAYER_ROWS,
	START,
} from "../consts/setup-markup.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";

export function readSetupPlayers(dialog, count) {
	const rows = $$(PLAYER_ROWS, dialog);
	return {
		animals: rows
			.slice(0, count)
			.map((row) => $(DRAW_ANIMAL_IMAGE, row).dataset.animal),
		names: rows.map((row) => $(NAME_INPUT, row).value),
		readDefaultName: (slot) => $(NAME_INPUT, rows[slot]).placeholder,
	};
}

export const readCaptionChoice = (dialog) => $(CAPTION_SWITCH, dialog).checked;

export function bindStartPress(page, onPress) {
	page.getElementById(START)?.addEventListener("click", onPress);
}

export function readStartFields(dialog) {
	return {
		game: dialog.dataset.game,
		isOpen: !dialog.hidden,
		page: dialog.dataset.page,
	};
}

export const readSetupNames = (dialog) =>
	$$(NAME_INPUT, dialog).map((field) => field.placeholder);

export const readAreaName = (chips, area) =>
	chips.find((chip) => chip.dataset.area === area)?.querySelector(FIELD_MARK)
		?.textContent;

export const readAreaNames = (chips) =>
	Object.fromEntries(
		chips
			.filter((chip) => chip.dataset.area !== ALL_AREAS)
			.map((chip) => [chip.dataset.area, $(FIELD_MARK, chip).textContent]),
	);
