// Stylesheet consumers need rule boundaries without interpreting values inside declaration blocks.
const trivia = /(?:[ \t\r\n\f]+|\/\*[^]*?\*\/)+/y;
const group = /^@(media|supports|container|layer|scope|starting-style)(?=[ \t\r\n\f(]|$)/i;
const query = /^@(media|container)(?=[ \t\r\n\f(]|$)/i;
const matchesOpen = { ')': '(', ']': '[', '}': '{' };

function conditionText(prelude) {
  return prelude.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[^]*?\*\//g, token => token.startsWith('/*') ? ' ' : token).trim();
}

function importCondition(statement) {
  const match = /^@import\s*(?:url\(\s*(?:"([^"\\]*)"|'([^'\\]*)'|([^()\s"'\\]+))\s*\)|"([^"\\]*)"|'([^'\\]*)')\s*([\s\S]*);$/i.exec(statement);
  if (!match) throw Error('unsupported stylesheet import address');
  const media = match[6].trim();
  return { address: match.slice(1,6).find(value => value !== undefined), query: media && (/^(layer|supports)\b/i.test(media) ? statement : '@media '+media) };
}

export function readOrderedRules(css, order = records => records) {
  const queries = new Set();
  const imports = [];
  let rules = 0;
  let index = 0;
  // Only rule-list positions discard trivia. Declaration values, selectors and unknown grammars retain their bytes.
  function block(isRuleList, isNested) {
    const records = [];
    let start = index;
    function startMember() {
      if (isRuleList) {
        trivia.lastIndex = index;
        index += trivia.exec(css)?.[0].length ?? 0;
      }
      start = index;
    }
    startMember();
    const brackets = [];
    while (index < css.length) {
      const character = css[index++];
      if (character === '\\') {
        index++;
      } else if (character === '"' || character === "'") {
        let closed = false;
        while (index < css.length) {
          const inside = css[index++];
          if (inside === character) { closed = true; break; }
          if (inside === '\\') index++;
          else if (/[\n\r\f]/.test(inside)) throw Error('newline inside CSS string');
        }
        if (!closed) throw Error('unterminated CSS string');
      } else if (character === '/' && css[index] === '*') {
        const end = css.indexOf('*/', index + 1);
        if (end < 0) throw Error('unterminated CSS comment');
        index = end + 2;
      } else if ('(['.includes(character) || (brackets.length && character === '{')) {
        brackets.push(character);
      } else if (character === ')' || character === ']' || (brackets.length && character === '}')) {
        if (brackets.pop() !== matchesOpen[character]) throw Error('unmatched CSS delimiter');
      } else if (brackets.length) {
        continue;
      } else if (character === '{') {
        const header = css.slice(start, index - 1);
        const heading = header.replace(/^(?:[ \t\r\n\f]+|\/\*[^]*?\*\/)+/, '');
        const bodyStart = index;
        if (/^@[\w-]*\\/.test(heading)) throw Error('escaped at-rule name requires a condition census');
        const condition = heading.startsWith('@') ? conditionText(heading) : '';
        if (query.test(condition)) queries.add(condition);
        const nestedRuleList = isRuleList && group.test(condition);
        const children = block(nestedRuleList, true);
        if (isRuleList) {
          rules++;
          records.push({ header, body: nestedRuleList ? children : css.slice(bodyStart, index - 1) });
        }
        startMember();
      } else if (character === ';') {
        if (isRuleList) {
          const statement = css.slice(start, index);
          if (!statement.startsWith('@')) throw Error('unsupported statement in CSS rule list');
          records.push({ statement });
          rules++;
          if (/^@[\w-]*\\/.test(statement)) throw Error('escaped at-rule name requires a condition census');
          const normalized = conditionText(statement);
          if (/^@import(?=[ \t\r\n\f"'(])/i.test(normalized)) {
            const imported = importCondition(normalized);
            imports.push(imported.address);
            if (imported.query) queries.add(imported.query);
          }
        }
        startMember();
      } else if (character === '}') {
        if (!isNested || (isRuleList && start !== index - 1)) throw Error('unexpected end of CSS rule list');
        return order(records);
      }
    }
    if (isNested || brackets.length || (isRuleList && start !== index)) throw Error('incomplete CSS rule');
    return order(records);
  }
  return { records: block(true, false), queries: [...queries], rules, imports };
}
