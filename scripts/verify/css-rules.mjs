// Only adjacent rules for disjoint element types may commute in the comparison.
import { readOrderedRules } from '../lib/stylesheet-rules.mjs';

function orderDisjointTypes(records) {
  const ordered = [];
  let types = [];
  function flush() {
    // Stable sort preserves every pair with the same type. Each other pair matches disjoint elements.
    ordered.push(...types.sort((a,b) => a.type < b.type ? -1 : a.type > b.type ? 1 : 0).map(entry => entry.rule));
    types = [];
  }
  for (const rule of records) {
    const type = /^([a-z]+)[ \t\r\n\f]*$/.exec(rule.header ?? '')?.[1];
    if (type && typeof rule.body === 'string' && !/[{}@]/.test(rule.body)) types.push({ type, rule });
    else { flush(); ordered.push(rule); }
  }
  flush();
  return ordered;
}

export function readCssRules(css) {
  const parsed = readOrderedRules(css, orderDisjointTypes);
  // Encoding detection precedes tokenization. Escaped identifiers and unquoted URLs can change delimiter meaning.
  const requiresBytes = /@charset|\ufeff|\\|url\(\s*(?![\s"'])[^)]*(?:\/\*|[{}])/i.test(css);
  return { ...parsed, records: requiresBytes ? [{ bytes: css }] : parsed.records };
}
