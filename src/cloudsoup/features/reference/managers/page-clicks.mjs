// A row follows its name link or folds when a press does not select text.
import {
	pageDocument,
	hasSelection,
	OVERVIEW_SERVICE_ROW,
	$,
	OVERVIEW_SERVICE_LINK,
} from "../../../adapters/reference-page.mjs";
import { setRowOpen } from "./open-rows.mjs";

export function bindPageClicks() {
	pageDocument.addEventListener("click", (clickEvent) => {
		// a row: a click on it that did not end a selection opens or closes it (its button does the same for the keyboard)
		const head = clickEvent.target.closest(".row-head");
		if (head && !clickEvent.target.closest("a") && !hasSelection()) {
			const row = head.closest(".row");
			setRowOpen(row, !row.classList.contains("is-open"), true);
			return;
		}
		// a service's row: a click on it that did not end a selection follows its name's link
		const serviceRow = clickEvent.target.closest(OVERVIEW_SERVICE_ROW);
		if (
			serviceRow &&
			!clickEvent.target.closest("a, button") &&
			!hasSelection()
		) {
			$(OVERVIEW_SERVICE_LINK, serviceRow).click();
		}
	});
}
