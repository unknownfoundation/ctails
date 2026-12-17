// A stacked table uses its native layout. Only a wide comparison needs fitted columns.
import {
	pageDocument,
	$,
	$$,
	COMPARISON_FRAME,
} from "../../../adapters/reference-page.mjs";
import { measureComparisonColumn } from "./measure-comparison-columns.mjs";
import { allocateComparisonWidths } from "../../../engine/allocate-comparison-widths.mjs";
import { updateCurrentPanel } from "./panel-tabs.mjs";

function applyComparisonWidths(table, widths) {
	const group = pageDocument.createElement("colgroup");
	widths.forEach((width) => {
		const column = pageDocument.createElement("col");
		column.style.width = width + "px";
		group.appendChild(column);
	});
	table.prepend(group);
	table.style.tableLayout = "fixed";
	table.style.width = widths.reduce((sum, width) => sum + width, 0) + "px";
}

function updateComparisonOverflow(frame) {
	const hasOverflow = frame.scrollWidth > frame.clientWidth;
	if (hasOverflow) {
		frame.setAttribute("data-overflows", "");
		frame.tabIndex = 0;
	} else {
		frame.removeAttribute("data-overflows");
		frame.removeAttribute("tabindex");
	}
}

export function fitTable(frame) {
	const table = $("table", frame);
	const old = $("colgroup", table);
	const scroll = frame.scrollLeft;
	if (old) old.remove();
	table.style.width = "";
	table.style.tableLayout = "";
	if (
		!frame.clientWidth ||
		getComputedStyle(table.tHead).position === "absolute"
	) {
		frame.removeAttribute("data-overflows");
		frame.removeAttribute("tabindex");
		return;
	}

	const rows = $$("tbody tr.ty-row", table);
	const columns = Array.from(table.tHead.rows[0].cells, (head, index) =>
		measureComparisonColumn(
			head,
			rows.map((row) => row.cells[index]),
		),
	);
	const widths = allocateComparisonWidths(columns, frame.clientWidth);
	applyComparisonWidths(table, widths);
	updateComparisonOverflow(frame);
	frame.scrollLeft = scroll;
}

export function fitTables() {
	$$(COMPARISON_FRAME).forEach(fitTable);
}

export function bindComparisonTables() {
	window.addEventListener("resize", () => {
		updateCurrentPanel();
		fitTables();
	});
}
