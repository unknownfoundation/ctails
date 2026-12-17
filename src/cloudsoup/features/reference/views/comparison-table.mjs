// Use the same figures, flags and column labels in service comparisons and comparisons of types.
import {
	renderConditionField,
	renderField,
	buildDomId,
} from "../../../pages/field-markup.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderLabelledWord, renderWord } from "../../../pages/locales.mjs";
import { writeBuildProblem } from "../../../../shared/build/problems.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import { renderLegacyId, renderPartLines } from "./statement-lines.mjs";
import { prepareComparisonTable } from "../../../engine/comparison-table.mjs";

const YES = drawing("yes-mark");
const NO = drawing("no-mark");
function renderComparisonCell({ value, column, kind, pointer }) {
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
	const wrap = (kind, body) =>
		`<td role="cell" class="${kind}"${value ? ` id="${buildDomId(pointer)}"` : ""} data-heading="${heading}">${body}</td>`;
	if (kind === "nil")
		return wrap(
			kind,
			renderLabelledWord("panel.emptyCell", { attrs: ' class="cell-value"' }),
		);
	const condition = value.condition
		? renderConditionField(value.text, value.condition, {
				attrs: ' class="cond"',
			})
		: "";
	if (kind === "yes-no") {
		return wrap(
			kind,
			`<span class="cell-value">${value.flag ? YES : NO}${renderField(value.text, { attrs: ' class="yn-w"' })}${condition}</span>`,
		);
	}
	if (kind === "num")
		return wrap(
			kind,
			`<span class="cell-value">${renderField(value.text, { attrs: ' class="n"' })}${condition}</span>`,
		);
	return wrap(
		kind,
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
		attrs: ` class="ty-name"${row.type === currentRow ? ' aria-current="page"' : ""}`,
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
	} = prepareComparisonTable(table, {
		rowPrefix,
		items,
		reportProblem: writeBuildProblem,
	});
	const head = `<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">${renderField(name)}</th>${table.columns.map((column, index) => `<th role="columnheader" scope="col" class="${figureColumnsByIndex[index] ? "num" : ""}">${renderColumnHeading(column)}</th>`).join("")}</tr></thead>`;
	const rows = preparedRows
		.map(({ row, type, rowId, cells: preparedCells }) => {
			const cells = preparedCells.map(renderComparisonCell).join("");
			const definition = type
				? `<div class="ty-def">${renderPartLines(type.lines, { hasTargetLinks: false })}</div>`
				: "";
			return `<tr class="ty-row" role="row" id="${buildDomId(rowId)}"><th scope="row" role="rowheader"${type ? renderLegacyId(type) : ""}>${renderRowName(row, currentRow)}${definition}</th>${cells}</tr>`;
		})
		.join("");
	return `<div class="tframe" role="region" aria-labelledby="${headId}" data-wide-columns="${tracks}"><table class="cmp" role="table" aria-labelledby="${headId}" data-cols="${columnCount}">${head}<tbody role="rowgroup">${rows}</tbody></table></div>`;
}

export { renderComparisonTable };
