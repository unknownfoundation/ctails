import {
	ACTION_ABANDON,
	ACTION_DRAW,
	ACTION_PAUSE,
} from "../../../consts/game-vocabulary.mjs";
import { TABLE_SELECTOR } from "../../../consts/page-markup.mjs";
import {
	CHOICE_ITEM,
	CRITTER_SELECTOR,
	DRAW_CARD,
	END_GAME,
	FLASH_PLACES,
	HAND_CARD_ITEM,
	HAND_TOGGLE,
	LEAVE_BUTTON_CLASS,
	LEAVE_DIALOG,
	PAUSE_ART,
	PAUSE_CONTROLS,
	PAUSE_END,
	PAUSE_RULES,
	PICK,
	QUESTION_PANEL,
	QUESTION_WINDOW_SELECTOR,
	RULES_OPEN,
	SUITS_BUTTON,
} from "../consts/table-markup.mjs";
import {
	CONTROL_CHOICE,
	CONTROL_END,
	CONTROL_HAND,
	CONTROL_LEAVE,
	CONTROL_REPLAY,
} from "../consts/table-vocabulary.mjs";

export const readFamilyPress = (event) => event.target.closest(".fam-forest");

export const readRulesPress = (event) =>
	event.target.closest(`#${RULES_OPEN},${PAUSE_RULES}`);

export const readControlAddress = (control) => control.href;

export const writePreventedPressDefault = (event) => event.preventDefault();

export const writeStoppedPressPropagation = (event) => {
	event.stopImmediatePropagation();
	event.preventDefault();
};

export const readTableControl = (event) => {
	const target = event.target;
	if (
		target.closest("#page-notices") ||
		!target.closest(`${TABLE_SELECTOR},${QUESTION_WINDOW_SELECTOR}`)
	)
		return;
	const control = target.closest(`button,a,${CHOICE_ITEM}`);
	if (
		!control ||
		control.closest(CRITTER_SELECTOR) ||
		control.closest(PAUSE_ART)
	)
		return;
	if (control.matches("a") && !control.closest(LEAVE_DIALOG)) return;
	return control;
};

export const readLeaveControl = (control) => {
	if (!control.closest(LEAVE_DIALOG)) return;
	if (control.matches(`.${LEAVE_BUTTON_CLASS}`)) return CONTROL_LEAVE;
	if (control.matches(`[data-go="${CONTROL_REPLAY}"]`)) return CONTROL_REPLAY;
};

export const readTableControlKind = (control) => {
	if (control.matches(PAUSE_CONTROLS)) return ACTION_PAUSE;
	if (control.id === END_GAME) return CONTROL_END;
	if (control.matches(PAUSE_END)) return ACTION_ABANDON;
};

export const readPlayControlKind = (control) => {
	if (control.id === DRAW_CARD) return ACTION_DRAW;
	if (control.matches(HAND_TOGGLE)) return CONTROL_HAND;
	if (control.matches(CHOICE_ITEM)) return CONTROL_CHOICE;
};

export const isQuestionControl = (control) =>
	Boolean(control.closest(QUESTION_PANEL));

export const readChoiceButton = (control, findElement) =>
	findElement("button", control);

export const readPressedCard = (button) => {
	if (!button.matches(PICK)) return;
	const row = button.closest(HAND_CARD_ITEM) ?? button.closest(FLASH_PLACES);
	if (row) return { row, id: row.dataset.card };
};

export const readBoardMove = (button) =>
	button.dataset.move ? JSON.parse(button.dataset.move) : undefined;

export const readPressedSuit = (button) =>
	button.matches(SUITS_BUTTON) ? { suit: button.dataset.suit } : undefined;

export const isControlDisabled = (control) => control.disabled;

export const writeControlDisabled = (control, disabled) => {
	control.disabled = disabled;
};
