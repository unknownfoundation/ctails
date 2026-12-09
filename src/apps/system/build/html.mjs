// The sheets escape markup and write calendar dates with the family's locale.
import { escapeHtmlValue } from '../../../../scripts/build/escape.mjs';
import { renderWord } from './locales.mjs';

const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function formatDayMonthYear(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return renderWord('date.day', { day, month: renderWord(`month.${MONTH_KEYS[month - 1]}`), year });
}
const renderTimeElement = (iso) => `<time datetime="${escapeHtmlValue(iso)}">${formatDayMonthYear(iso)}</time>`;

const formatSignedFigure = value => value.startsWith('−') ? renderWord('number.negative', { value: escapeHtmlValue(value.slice(1)) }) : escapeHtmlValue(value);

export { escapeHtmlValue, formatDayMonthYear, formatSignedFigure, renderTimeElement };
