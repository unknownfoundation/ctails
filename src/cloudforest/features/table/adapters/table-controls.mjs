import { TABLE_SELECTOR } from "../../../consts/page-markup.mjs";
import {
	CHOICE_ITEM,
	CREATURE_SELECTOR,
	DRAW_CARD,
	END_GAME,
	FLASH_PLACES,
	HAND_CARD_ITEM,
	HAND_TOGGLE,
	LEAVE_DIALOG,
	PAUSE_ART,
	PAUSE_CONTROLS,
	PAUSE_END,
	PAUSE_RULES,
	PICK,
	QUESTION_PANEL,
	RULES_OPEN,
	SUITS_BUTTON,
	QUESTION_WINDOW_SELECTOR,
} from "../consts/table-markup.mjs";

export const readFamilyPress = (event) => event.target.closest(".fam-forest");

export const readRulesPress = (event) =>
	event.target.closest("#" + RULES_OPEN + "," + PAUSE_RULES);

export const readControlAddress = (control) => control.href;

export const stopPressDefault = (event) => event.preventDefault();

export function stopPressPropagation(event) {
	event.stopImmediatePropagation();
	event.preventDefault();
}

export function readTableControl(event) {
	const target = event.target;
	if (
		target.closest("#page-notices") ||
		!target.closest(TABLE_SELECTOR + "," + QUESTION_WINDOW_SELECTOR)
	)
		return;
	const control = target.closest("button,a," + CHOICE_ITEM);
	if (
		!control ||
		control.closest(CREATURE_SELECTOR) ||
		control.closest(PAUSE_ART)
	)
		return;
	if (control.matches("a") && !control.closest(LEAVE_DIALOG)) return;
	return control;
}

export function readLeaveControl(control) {
	if (!control.closest(LEAVE_DIALOG)) return;
	if (control.matches(".leave-button")) return "leave";
	if (control.matches('[data-go="replay"]')) return "replay";
}

export function readTableControlKind(control) {
	if (control.matches(PAUSE_CONTROLS)) return "pause";
	if (control.id === END_GAME) return "end";
	if (control.matches(PAUSE_END)) return "abandon";
}

export function readPlayControlKind(control) {
	if (control.id === DRAW_CARD) return "draw";
	if (control.matches(HAND_TOGGLE)) return "hand";
	if (control.matches(CHOICE_ITEM)) return "choice";
}

export const isQuestionControl = (control) =>
	Boolean(control.closest(QUESTION_PANEL));

export const readChoiceButton = (control, findElement) =>
	findElement("button", control);

export function readPressedCard(button) {
	if (!button.matches(PICK)) return;
	const row = button.closest(HAND_CARD_ITEM) ?? button.closest(FLASH_PLACES);
	if (row) return { row, id: row.dataset.card };
}

export const readBoardMove = (button) => button.dataset.move;

export const readPressedSuit = (button) =>
	button.matches(SUITS_BUTTON) ? { suit: button.dataset.suit } : undefined;

export const isControlDisabled = (control) => control.disabled;

export const writeControlDisabled = (control, disabled) => {
	control.disabled = disabled;
};
