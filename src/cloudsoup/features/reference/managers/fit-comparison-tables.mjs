// A stacked table uses its native layout. Only a wide comparison needs fitted columns.
import { allocateComparisonWidths } from "../engine/allocate-comparison-widths.mjs";
import { measureComparisonColumn } from "./measure-comparison-columns.mjs";

export function createComparisonFitting(layout, view, updateCurrentPanel) {
	function fitTable(frame) {
		const table = layout.tableIn(frame);
		const scroll = layout.readScroll(frame);
		view.resetWidths(table);
		if (!layout.availableWidth(frame) || layout.isStacked(table)) {
			view.paintOverflow(frame, false);
			return;
		}

		const columns = layout
			.readColumns(table)
			.map(({ head, cells }) => measureComparisonColumn(layout, head, cells));
		const widths = allocateComparisonWidths(
			columns,
			layout.availableWidth(frame),
		);
		const total = widths.reduce((sum, width) => sum + width, 0);
		view.paintWidths(table, widths, total);
		view.paintOverflow(frame, layout.hasOverflow(frame));
		layout.restoreScroll(frame, scroll);
	}

	function fitTables(inView = false) {
		layout.frames(inView).forEach(fitTable);
	}

	function bindComparisonTables() {
		layout.onResize(() => {
			updateCurrentPanel();
			fitTables();
		});
	}

	return { bindComparisonTables, fitTables, fitTable };
}
