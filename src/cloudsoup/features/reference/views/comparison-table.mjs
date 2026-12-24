// Use the same figures, flags and column labels in service comparisons and comparisons of types.

import { writeBuildProblem } from "../../../../shared/build/problems.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { buildComparisonTable } from "../engine/comparison-table.mjs";

export function buildComparisonView({
	renderConditionField,
	renderField,
	buildDomId,
	renderLabelledWord,
	renderWord,
	drawing,
	renderLegacyId,
	renderPartLines,
}) {
	const yes = drawing("yes-mark");
	const no = drawing("no-mark");
	function renderComparisonCell({ value, column, cellForm, pointer }) {
		const unit = column.unitLabel;
		// The phone layout repeats the column header's text alongside the value.
		const heading = unit
			? renderWord("format.headingUnit", {
					fill: {
						heading: formatHtmlText(column.heading.text),
						unit: formatHtmlText(unit.text),
					},
				})
			: formatHtmlText(column.heading.text);
		const renderCell = (cellForm, body) =>
			`<td role="cell" class="${cellForm}"${value ? ` id="${buildDomId(pointer)}"` : ""} data-heading="${heading}">${body}</td>`;
		if (cellForm === "nil")
			return renderCell(
				cellForm,
				renderLabelledWord("panel.emptyCell", { attrs: ' class="cell-value"' }),
			);
		const condition = value.condition
			? renderConditionField(value.text, value.condition, {
					attrs: ' class="condition"',
				})
			: "";
		if (cellForm === "yes-no") {
			return renderCell(
				cellForm,
				`<span class="cell-value">${value.flag ? yes : no}${renderField(value.text, { attrs: ' class="yn-w"' })}${condition}</span>`,
			);
		}
		if (cellForm === "numeric")
			return renderCell(
				cellForm,
				`<span class="cell-value">${renderField(value.text, { attrs: ' class="cell-figure"' })}${condition}</span>`,
			);
		return renderCell(
			cellForm,
			`<span class="cell-value">${renderField(value.text)}${condition}</span>`,
		);
	}

	function renderColumnHeading(column) {
		const unit = column.unitLabel;
		if (!unit) return renderField(column.heading);
		return renderLabelledWord("format.headingUnit", {
			fill: { heading: renderField(column.heading), unit: renderField(unit) },
			sources: {
				heading: { field: column.heading.ref },
				unit: { field: unit.ref },
			},
		});
	}

	function renderRowName(row, currentRow) {
		return renderField(row.name, {
			attrs: ` class="type-name"${row.type === currentRow ? ' aria-current="page"' : ""}`,
		});
	}

	function renderComparisonTable(
		table,
		{ name, headId, rowPrefix = "", currentRow = null, items = null },
	) {
		const {
			rows: preparedRows,
			figureColumnsByIndex,
			columnCount,
			tracks,
		} = buildComparisonTable(table, {
			rowPrefix,
			items,
			reportProblem: writeBuildProblem,
		});
		const head = `<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">${renderField(name)}</th>${table.columns.map((column, index) => `<th role="columnheader" scope="col" class="${figureColumnsByIndex[index] ? "numeric" : ""}">${renderColumnHeading(column)}</th>`).join("")}</tr></thead>`;
		const rows = preparedRows
			.map(({ row, type, rowId, cells: preparedCells }) => {
				const cells = preparedCells.map(renderComparisonCell).join("");
				const definition = type
					? `<div class="type-definition">${renderPartLines(type.lines, { hasTargetLinks: false })}</div>`
					: "";
				return `<tr class="type-row" role="row" id="${buildDomId(rowId)}"><th scope="row" role="rowheader"${type ? renderLegacyId(type) : ""}>${renderRowName(row, currentRow)}${definition}</th>${cells}</tr>`;
			})
			.join("");
		return `<div class="table-frame" role="region" aria-labelledby="${headId}" data-wide-columns="${tracks}"><table class="comparison" role="table" aria-labelledby="${headId}" data-columns="${columnCount}">${head}<tbody role="rowgroup">${rows}</tbody></table></div>`;
	}

	return { renderComparisonTable };
}
