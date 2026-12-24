// The setup manager opens its dialog and returns focus in the order of the controls.
import { NAME_INPUT } from "../consts/setup-markup.mjs";

const isShown = (element) =>
	element.getClientRects().length > 0 && !element.disabled;

export const showSetupDialog = (dialog) => {
	dialog.hidden = false;
	dialog.showModal();
};

export const hideSetupDialog = (dialog) => {
	dialog.close();
	dialog.hidden = true;
};

export const hidePortraitChoices = (choices, opener) => {
	choices.hidden = true;
	opener.setAttribute("aria-expanded", "false");
};

export const showSetupPortraitChoices = (choices, opener) => {
	opener.setAttribute("aria-expanded", "true");
	opener.closest("li").append(choices);
	choices.hidden = false;
	choices.querySelector('[aria-pressed="true"]').focus();
};

export const showNextNameFocus = ({
	dialog,
	selectElements,
	event,
	following = globalThis.Node.DOCUMENT_POSITION_FOLLOWING,
}) => {
	const input = event.target;
	if (!(input.matches(NAME_INPUT) && dialog.contains(input))) return;
	event.preventDefault();
	const row = input.closest("li");
	const fields = selectElements(NAME_INPUT, dialog).filter(isShown);
	const after =
		fields[fields.indexOf(input) + 1] ||
		selectElements("button, a[href], input", dialog).find(
			(element) =>
				isShown(element) &&
				// biome-ignore lint/suspicious/noBitwiseOperators: compareDocumentPosition returns a bit mask
				row.compareDocumentPosition(element) & following &&
				!row.contains(element),
		);
	after?.focus();
};
