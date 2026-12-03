// Writing into HTML: the family's escape and dates (scripts/build/), a text or a day of the data in its own element,
// marked by the field it is (data-field), and the DOM id of a data id (the family's addresses).
import { E } from '../../../../scripts/build/escape.mjs';
import { L, T } from './locales.mjs';
import { dmy } from '../../../../scripts/build/dates.mjs';
import { makeDomId } from '../../../family/lib/addresses.mjs';

// a card’s text and field reference in its own element, which names its field; `attrs` more attributes of it
const field = (text, { tag = 'span', attrs = '' } = {}) => `<${tag} data-field="${E(text.ref)}"${attrs}>${E(text.text)}</${tag}>`;

// A condition says when a fact's value holds. The records give it as a bare phrase, beside the value's text, which
// stands at `…text`; its field is that record's `…condition`.
const VALUE_TEXT = 'text';
const CONDITION = 'condition';
const conditionRef = text => {
  if (!text.ref.endsWith('.' + VALUE_TEXT)) throw new Error(`a condition beside ${text.ref}: the value's field does not end in .${VALUE_TEXT}`);
  return text.ref.slice(0, -VALUE_TEXT.length) + CONDITION;
};
// the condition of the value whose text is `text`, in its own element and named by its field
const conditionField = (text, condition, options) => field({ text: condition, ref: conditionRef(text) }, options);

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].map(key => T('month.' + key));

const reasonText = reason => L('service.reason', { fill: { reason: field(reason) }, sources: { reason: { field: reason.ref } } });

// a card’s day and field reference in its <time>, which names its field
const fieldDay = (day) => `<time datetime="${E(day.day)}" data-field="${E(day.ref)}">${dmy(day.day, months)}</time>`;

const checkedDate = day => day ? L('service.checkedOn', {
  tag: 'p', attrs: ' class="checked-on"', fill: { date: fieldDay(day) },
  sources: { date: { day: { field: day.ref } } },
}) : '';

export { checkedDate, conditionField, E, field, fieldDay, reasonText, makeDomId };
