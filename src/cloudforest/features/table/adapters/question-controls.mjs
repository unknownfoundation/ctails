import {
	CARD,
	QUESTION_BODY,
	QUESTION_CONTROLS,
	QUESTION_HEADING,
	QUESTION_PANEL,
} from "../consts/table-markup.mjs";

const readQuestionControlIdentity = (control) => {
	if (control.matches("a[href]")) return `link:${control.href}`;
	const label = control.getAttribute("aria-label");
	if (label)
		return JSON.stringify([
			control.closest("[data-seat]")?.dataset.seat ?? null,
			label,
		]);
	return control.dataset.move ?? null;
};

export const readQuestionHeading = (page) =>
	page.getElementById(QUESTION_HEADING);

export const readQuestionFocus = (dialog, selectElements, identity) =>
	selectElements(QUESTION_CONTROLS, dialog).find(
		(control) =>
			!control.disabled && readQuestionControlIdentity(control) === identity,
	);

export const bindQuestionControls = (
	page,
	{ onFocus, pausePointer, press },
) => {
	page.addEventListener("focusin", (event) => {
		if (event.target.closest?.(QUESTION_PANEL)) {
			const identity = readQuestionControlIdentity(event.target);
			if (identity !== null) onFocus(identity);
		}
	});
	page.addEventListener("pointerdown", (event) => pausePointer(event), true);
	page.addEventListener("click", press, true);
};

export const readQuestionScroll = (dialog, findElement) =>
	findElement(QUESTION_BODY, dialog).scrollTop;

export const readQuestionBody = (dialog, findElement) =>
	findElement(QUESTION_BODY, dialog);

export const readLiftedCardLabel = (button, findElement, name) =>
	button.getAttribute("aria-label") ?? name(findElement(CARD, button));
