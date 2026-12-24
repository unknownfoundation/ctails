// Review addressing reads the opened setup and releases sample name fields when focus leaves them.
import {
	NAME_FIELD_CLASS,
	NAME_INPUT,
	SETUP_HEADING_ID,
} from "../consts/setup-markup.mjs";

export const readSetupHeading = (page) => page.getElementById(SETUP_HEADING_ID);

export const writeOpeningTableRelease = (page) =>
	page.documentElement.removeAttribute("data-opening-table");

export const readReviewNameField = (dialog, findElement) =>
	findElement(NAME_INPUT, dialog);

export const readReviewNameHolder = (field) =>
	field.closest(`.${NAME_FIELD_CLASS}`);

export const bindReviewBlurListener = (field, clear) => {
	field.addEventListener("blur", clear, { once: true });
};

export const focusReviewName = (field) => {
	field.focus({ preventScroll: true });
	field.setSelectionRange(field.value.length, field.value.length);
};
