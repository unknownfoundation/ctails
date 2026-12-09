// Use the same figures, flags and column labels in service comparisons and comparisons of types.
import { conditionField, E, field, makeDomId } from '../../build/field-markup.mjs';
import { L, T } from '../../build/locales.mjs';
import { warn } from '../../../apps/cloudsoup/build/problems.mjs';
import { drawing } from '../../build/drawings.mjs';
import { legacyId, partLines } from './statement-lines.mjs';
import { sectionColumns } from './section.mjs';

const YES = drawing('yes');
const NO = drawing('no');
const MEASURED = ['number', 'range'];
const FLAG = 'flag';

// a column of figures: its kind is measured, it has a unit, and some row holds a figure in it
function figureColumns(table) {
  return table.columns.map((column, index) => Boolean(column.unit) && MEASURED.includes(column.kind) &&
    table.rows.some(row => Number.isFinite(row.cells[index]?.maximum)));
}

function cell(value, { column, isFigureColumn, pointer }) {
  const unit = column.unitLabel;
  // The phone layout repeats the column header's text alongside the value.
  const heading = unit ? T('format.headingUnit', { fill: { heading: E(column.heading.text), unit: E(unit.text) } }) : E(column.heading.text);
  const wrap = (kind, body) => `<td role="cell" class="${kind}"${value ? ` id="${makeDomId(pointer)}"` : ''} data-heading="${heading}">${body}</td>`;
  if (value === null) return wrap('nil', L('panel.emptyCell', { attrs: ' class="cell-value"' }));
  const condition = value.condition ? conditionField(value.text, value.condition, { attrs: ' class="cond"' }) : '';
  if (column.kind === FLAG && value.flag !== null) {
    return wrap('yes-no', `<span class="cell-value">${value.flag ? YES : NO}${field(value.text, { attrs: ' class="yn-w"' })}${condition}</span>`);
  }
  if (isFigureColumn && Number.isFinite(value.maximum)) return wrap('num', `<span class="cell-value">${field(value.text, { attrs: ' class="n"' })}${condition}</span>`);
  return wrap('txt', `<span class="cell-value">${field(value.text)}${condition}</span>`);
}

function columnHeading(column) {
  const unit = column.unitLabel;
  if (!unit) return field(column.heading);
  return L('format.headingUnit', {
    fill: { heading: field(column.heading), unit: field(unit) },
    sources: { heading: { field: column.heading.ref }, unit: { field: unit.ref } },
  });
}

function rowName(row, currentRow) {
  return field(row.name, { attrs: ` class="ty-name"${row.type === currentRow ? ' aria-current="page"' : ''}` });
}

function comparisonTable(table, { name, headId, rowPrefix = '', currentRow = null, items = null }) {
  const detailsById = new Map(items?.map(item => [item.id, item]));
  for (const item of detailsById.values()) {
    if (!table.rows.some(row => row.type === item.id)) warn(`the kind ${item.id} has no row in its table`);
  }

  const isFigureColumn = figureColumns(table);
  const columnCount = table.columns.length + 1;
  const head = `<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">${field(name)}</th>${table.columns.map((column, index) => `<th role="columnheader" scope="col" class="${isFigureColumn[index] ? 'num' : ''}">${columnHeading(column)}</th>`).join('')}</tr></thead>`;
  const rows = table.rows.map(row => {
    const type = detailsById.get(row.type);
    if (items && !type) warn('no type ' + row.type);
    // Service identifiers already name the card article. Scope comparison anchors to the table.
    const rowId = rowPrefix + row.type;
    const cells = row.cells.map((value, index) => {
      const column = table.columns[index];
      return cell(value, { column, isFigureColumn: isFigureColumn[index], pointer: rowId + ':' + column.attribute });
    }).join('');
    const definition = type ? `<div class="ty-def">${partLines(type.lines, { linkTargets: false })}</div>` : '';
    return `<tr class="ty-row" role="row" id="${makeDomId(rowId)}"><th scope="row" role="rowheader"${type ? legacyId(type) : ''}>${rowName(row, currentRow)}${definition}</th>${cells}</tr>`;
  }).join('');
  return `<div class="tframe" role="region" aria-labelledby="${headId}" data-wide-columns="${sectionColumns('table', table.rows.length)}"><table class="cmp" role="table" aria-labelledby="${headId}" data-cols="${columnCount}">${head}<tbody role="rowgroup">${rows}</tbody></table></div>`;
}

export { comparisonTable };
