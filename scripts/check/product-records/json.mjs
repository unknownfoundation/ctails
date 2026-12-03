// JSON.parse checks grammar and decodes strings. Walk the original tokens too because JSON.parse keeps only the last key.
const TOKENS = /"(?:[^"\\]|\\[\s\S])*"|[{}\[\]:,]|[^{}\[\]:,"\s]+/g;

export function readJsonRecord(text, duplicates) {
  const value = JSON.parse(text);
  const tokens = text.matchAll(TOKENS);
  const next = () => tokens.next().value?.[0];

  function visit(token, path) {
    if (token === '{') {
      const keys = new Set();
      for (let keyToken = next(); keyToken !== '}'; keyToken = next()) {
        const key = JSON.parse(keyToken);
        const member = /^[\w-]+$/.test(key) ? path + '.' + key : path + '[' + keyToken + ']';
        if (keys.has(key)) duplicates.push(member + ': duplicate JSON key ' + JSON.stringify(key));
        keys.add(key);
        next();
        visit(next(), member);
        if (next() === '}') break;
      }
    } else if (token === '[') {
      let index = 0;
      for (let element = next(); element !== ']'; element = next()) {
        visit(element, path + '[' + index++ + ']');
        if (next() === ']') break;
      }
    }
  }

  visit(next(), '$');
  return value;
}
