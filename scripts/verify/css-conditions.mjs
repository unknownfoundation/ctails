// Expose the two sides of each feature without assuming a root font size or rounding a boundary.
const COLON_VALUE_GROUP = 3;
const opposite = { '<': '>=', '<=': '>', '>': '<=', '>=': '<', '=': '!=' };
const reversed = { '<': '>', '<=': '>=', '>': '<', '>=': '<=', '=': '=' };

export function describeCondition(query) {
  const edges = [];
  function edge(feature, operator, value) {
    edges.push({ query, matches: [feature, operator, value].join(' '), otherSide: [feature, opposite[operator], value].join(' ') });
  }
  for (const [, expression] of query.matchAll(/\(([^()]*)\)/g)) {
    const colon = /^\s*(?:(min|max)-)?([\w-]+)\s*:\s*([^:]+?)\s*$/.exec(expression);
    if (colon) {
      edge(colon[2], ({ min: '>=', max: '<=' })[colon[1]] ?? '=', colon[COLON_VALUE_GROUP]);
      continue;
    }
    const parts = expression.trim().split(/\s*(<=|>=|[=<>])\s*/);
    for (let index = 1; index < parts.length; index += 2) {
      const [left, operator, right] = parts.slice(index - 1, index + 2);
      if (/^[a-z][\w-]*$/i.test(left)) edge(left, operator, right);
      else if (/^[a-z][\w-]*$/i.test(right)) edge(right, reversed[operator], left);
    }
  }
  return edges.length ? edges : [{ query, matches: query, otherSide: 'complement of ' + query }];
}
