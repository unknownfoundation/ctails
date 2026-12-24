// Prepare the same comparison model for type rows and adjacent services.
import { resolveSectionColumns } from "./section-columns.mjs";

const measured = ["number", "range"];
const FLAG = "flag";

// Rows align numerically only when a measured column has an actual magnitude to compare.
function selectFigureColumns(table) {
	return table.columns.map(
		(column, index) =>
			Boolean(column.unit) &&
			measured.includes(column.kind) &&
			table.rows.some((row) => Number.isFinite(row.cells[index]?.maximum)),
	);
}

function resolveComparisonCellForm(value, column, hasFigures) {
	if (value === null) return "nil";
	if (column.kind === FLAG && value.flag !== null) return "yes-no";
	return hasFigures && Number.isFinite(value.maximum) ? "numeric" : "txt";
}

export function buildComparisonTable(
	table,
	{ rowPrefix, items, reportProblem },
) {
	const detailsById = new Map(items?.map((item) => [item.id, item]));
	for (const item of detailsById.values()) {
		if (!table.rows.some((row) => row.type === item.id))
			reportProblem(`the kind ${item.id} has no row in its table`);
	}
	const figureColumnsByIndex = selectFigureColumns(table);
	// Service identifiers also name the article. Its comparison rows need table-scoped addresses.
	const rows = table.rows.map((row) => {
		const type = detailsById.get(row.type);
		if (items && !type) reportProblem("no type " + row.type);
		const rowId = rowPrefix + row.type;
		// A cell beyond the columns has no heading to belong to, and a missing cell leaves its column empty: the build refuses both.
		if (row.cells.length !== table.columns.length)
			reportProblem(
				`the row ${row.type} has ${row.cells.length} cells for ${table.columns.length} columns`,
			);
		const cells = row.cells
			.slice(0, table.columns.length)
			.map((value, index) => {
				const column = table.columns[index];
				return {
					value,
					column,
					cellForm: resolveComparisonCellForm(
						value,
						column,
						figureColumnsByIndex[index],
					),
					pointer: rowId + ":" + column.attribute,
				};
			});
		return { row, type, rowId, cells };
	});
	return {
		rows,
		figureColumnsByIndex,
		columnCount: table.columns.length + 1,
		tracks: resolveSectionColumns("table", rows.length),
	};
}
