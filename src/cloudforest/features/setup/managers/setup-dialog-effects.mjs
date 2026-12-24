// The setup manager opens its dialog and returns focus in the order of the controls.
import { NAME_INPUT } from "../consts/setup-markup.mjs";
export function showSetupDialog(dialog) {
	dialog.hidden = false;
	dialog.showModal();
}

export function hideSetupDialog(dialog) {
	dialog.close();
	dialog.hidden = true;
}

export function hidePortraitChoices(choices, opener) {
	choices.hidden = true;
	opener.setAttribute("aria-expanded", "false");
}

export function showSetupPortraitChoices(choices, opener) {
	opener.setAttribute("aria-expanded", "true");
	opener.closest("li").append(choices);
	choices.hidden = false;
	choices.querySelector('[aria-pressed="true"]').focus();
}

export function showNextNameFocus({
	dialog,
	selectElements,
	event,
	following = globalThis.Node?.DOCUMENT_POSITION_FOLLOWING,
}) {
	const input = event.target;
	if (
		event.key !== "Enter" ||
		!input.matches ||
		!input.matches(NAME_INPUT) ||
		!dialog.contains(input)
	)
		return;
	event.preventDefault();
	const isShown = (element) =>
		element.getClientRects().length > 0 && !element.disabled;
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
}
