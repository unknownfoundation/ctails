// Sort only complete, uniquely named attributes. Keep every byte between the slots,
// including comments, end tags, text and the spelling of each attribute value.
import { parse } from '../check/html.mjs';

export function orderMarkupAttributes(markup, spelling = markup, offset = index => index) {
  if (!markup.includes('<')) return spelling;
  const parts = [];
  let end = 0;
  parse(markup, undefined, (ranges,start,stop) => {
    if (!/^[\t\n\f\r ]+$/.test(markup.slice(start,ranges[0].start)) ||
        !/^[\t\n\f\r ]*\/?>$/.test(markup.slice(ranges.at(-1).end,stop))) return;
    const ordered = ranges.toSorted((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    if (ranges.every((range,i) => range === ordered[i])) return;
    if (ranges.slice(1).some((range,i) => !/^[\t\n\f\r ]+$/.test(markup.slice(ranges[i].end, range.start)))) return;
    for (const [index, range] of ranges.entries()) {
      parts.push(spelling.slice(end, offset(range.start)), spelling.slice(offset(ordered[index].start), offset(ordered[index].end)));
      end = offset(range.end);
    }
  });
  return parts.length ? parts.join('') + spelling.slice(end) : spelling;
}
