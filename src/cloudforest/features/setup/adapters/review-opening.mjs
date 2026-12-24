// Review addresses read and move focus through the opened setup.
import { NAME_INPUT } from "../consts/setup-markup.mjs";
export const readReviewSetupGame = (dialog) => dialog.dataset.game;

export const readSetupHeading = (page) => page.getElementById("setup-h");

export const writeOpeningTableRelease = (page) =>
	page.documentElement?.removeAttribute("data-opening-table");

export const readReviewNameField = (dialog, findElement) =>
	findElement(NAME_INPUT, dialog);

export const readReviewNameHolder = (field) => field.closest(".name-field");

export function writeReviewBlurListener(field, clear) {
	field.addEventListener("blur", clear, { once: true });
}
