// Reading JavaScript as text without running it: where a quoted text ends, a walk over the code that skips comments
// and quoted texts and counts open brackets, and the text with its whole-line comments taken out. The bundles and the
// sound scripts share it, so what ships carries no comment line of its sources.

// the end of the quoted text that opens at `start`, a template included (its `${…}` is read as text)
function quotedEnd(text, start, lineComment, blockComment, options) {
  let i = start + 1;
  while (i < text.length && text[i] !== text[start]) {
    if (text[start] === '`' && text.startsWith('${', i)) {
      i = walkCode(text, i + 2, (character, _index, depth) => character === '}' && depth < 0,
        lineComment, blockComment, options) + 1;
    } else {
      i += text[i] === '\\' ? 2 : 1;
    }
  }
  return i + 1;
}

function regexEnd(text, start) {
  let inClass = false;
  for (let i = start + 1; i < text.length; i++) {
    const character = text[i];
    if (/[\r\n\u2028\u2029]/.test(character)) return start;
    if (character === '\\') { i++; continue; }
    if (character === '[') inClass = true;
    else if (character === ']') inClass = false;
    else if (character === '/' && !inClass) {
      while (/[a-z]/i.test(text[i + 1] ?? '')) i++;
      return i + 1;
    }
  }
  return start;
}

// This is not a full JavaScript lexer: it recognises expression contexts used by the built scripts until the bundler replaces it.
function canStartRegex(text, previous, from, preserveUncertainSlash) {
  if (previous < from) return true;
  const character = text[previous];
  if ('=(:,;![{?&|^~%*<>'.includes(character)) return true;
  if ('+-'.includes(character) && text[previous - 1] !== character) return true;
  if (preserveUncertainSlash && ')}+-'.includes(character)) return true;
  let wordStart = previous;
  while (wordStart > from && /[\w$]/.test(text[wordStart - 1])) wordStart--;
  return /^(?:return|throw|case|yield|typeof|void|delete)$/.test(text.slice(wordStart, previous + 1));
}

// calls `visit(character, index, depth)` for each character of code from `from` (a comment and a quoted text are
// skipped), `depth` being how many brackets stand open around it (a closing bracket after it is closed); stops where
// `visit` returns true and gives that index, else the text's length
export function walkCode(text, from, visit, lineComment, blockComment, options = {}) {
  let depth = 0;
  let i = from;
  let previous = from - 1;
  while (i < text.length) {
    const character = text[i];
    if (character === '"' || character === "'" || character === '`') {
      i = quotedEnd(text, i, lineComment, blockComment, options);
      previous = i - 1;
      continue;
    }
    if (character === '/' && text[i + 1] === '/') {
      const end = text.indexOf('\n', i);
      const next = end === -1 ? text.length : end;
      lineComment?.(i, next);
      i = next;
      continue;
    }
    if (character === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      const next = end === -1 ? text.length : end + 2;
      blockComment?.(i, next);
      i = next;
      continue;
    }
    if (character === '/' && canStartRegex(text, previous, from, options.preserveUncertainSlash)) {
      const end = regexEnd(text, i);
      if (end > i) { i = end; previous = end - 1; continue; }
    }
    if ('([{'.includes(character)) { if (visit(character, i, depth)) return i; depth++; }
    else if (')]}'.includes(character)) { depth--; if (visit(character, i, depth)) return i; }
    else if (visit(character, i, depth)) return i;
    if (!/\s/.test(character)) previous = i;
    i++;
  }
  return text.length;
}

export function withoutLineComments(text) {
  let kept = '', from = 0;
  walkCode(text, 0, () => false, (start, end) => {
    const line = text.lastIndexOf('\n', start - 1) + 1;
    if (text.slice(line, start).trim() || /^\/\/\s*[@!]/.test(text.slice(start, end))) return;
    kept += text.slice(from, line);
    from = end + 1;
  });
  return kept + text.slice(from);
}
