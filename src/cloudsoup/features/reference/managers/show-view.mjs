// ---------- the page's one view, as the page opens: its entrance, and the thing its address names ----------
import {
	view,
	root,
	pageDocument,
	$$,
	COMPARISON_FRAME,
	isReturning,
	focusTargetHeading,
} from "../../../adapters/reference-page.mjs";
import { fitTable } from "./fit-comparison-tables.mjs";
import { isRow, setRowOpen, revealPageTarget } from "./open-rows.mjs";
import { updateCurrentPanel } from "./panel-tabs.mjs";

export function showView(target) {
	// Wait for the typefaces before starting the entrance. The head would otherwise jump from rest back to its first frame.
	const ink = () => {
		view.classList.add("inked");
		root.classList.add("inks-ready");
	};
	if (pageDocument.fonts?.ready) pageDocument.fonts.ready.then(ink, ink);
	else ink();
	$$(COMPARISON_FRAME, view).forEach(fitTable);
	if (target) {
		if (isRow(target)) setRowOpen(target, true, false);
		if (!isReturning) revealPageTarget(target);
		focusTargetHeading(target);
	}
	updateCurrentPanel();
}
