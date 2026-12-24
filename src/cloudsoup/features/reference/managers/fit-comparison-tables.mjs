// A stacked table uses its native layout. Only a wide comparison needs fitted columns.
import { calculateComparisonWidths } from "../engine/calculate-comparison-widths.mjs";
import { measureComparisonColumn } from "./measure-comparison-columns.mjs";

export function buildComparisonFitting(layout, view, applyCurrentPanel) {
	function applyTableFit(frame) {
		const table = layout.tableIn(frame);
		const scroll = layout.readScroll(frame);
		view.paintDefaultWidths(table);
		if (!layout.availableWidth(frame) || layout.isStacked(table)) {
			view.paintOverflow(frame, false);
			return;
		}

		const columns = layout
			.readColumns(table)
			.map(({ head, cells }) => measureComparisonColumn(layout, head, cells));
		const widths = calculateComparisonWidths(
			columns,
			layout.availableWidth(frame),
		);
		const total = widths.reduce((sum, width) => sum + width, 0);
		view.paintWidths(table, widths, total);
		view.paintOverflow(frame, layout.hasOverflow(frame));
		layout.restoreScroll(frame, scroll);
	}

	function applyTableFits(inView = false) {
		layout.frames(inView).forEach(applyTableFit);
	}

	function bindComparisonTables() {
		layout.onResize(() => {
			applyCurrentPanel();
			applyTableFits();
		});
	}

	return { bindComparisonTables, applyTableFits, applyTableFit };
}
