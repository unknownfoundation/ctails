// Recognize comment tokens so source examples and data values keep their own rules.
const JSON_DESCRIPTION = /"([$]description|[$]comment|description|_|note)"\s*:\s*("(?:\\.|[^"\\])*")/g;
const JSON_HEADER = /"head"\s*:\s*\[((?:\s|,|"(?:\\.|[^"\\])*")*)\]/g;
const JSON_STRING = /"(?:\\.|[^"\\])*"/g;
const MARKUP_COMMENT = /<!--[\s\S]*?-->/g;
const STYLE_TOKENS = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;
const SCRIPT_TOKENS = /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|`(?:\\[\s\S]|[^`\\])*`|\/(?![/*\s])(?:\\.|\[(?:\\.|[^\]\\\r\n])*\]|[^/\\[\r\n])+\/[dgimsuvy]*(?=$|[\s,;.)}\]])/g;
const PYTHON_TOKENS = /#[^\r\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'/g;

const YAML_TOKENS = /(?<!\S)#[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|'(?:''|[^'\r\n])*'/g;

function* scriptComments(text) {
  for (const token of text.matchAll(SCRIPT_TOKENS)) {
    if (token[0].startsWith('//') || token[0].startsWith('/*')) yield token;
    if (token[0].startsWith('`')) {
      for (const comment of token[0].matchAll(MARKUP_COMMENT)) {
        comment.index += token.index;
        yield comment;
      }
    }
  }
}

function* jsonComments(file, text) {
  for (const token of text.matchAll(JSON_DESCRIPTION)) {
    if (token[1] === 'description' && !file.endsWith('.schema.json')) continue;
    token[0] = JSON.parse(token[2]);
    yield token;
  }
  if (!file.endsWith('/build.json')) return;
  for (const header of text.matchAll(JSON_HEADER)) {
    const start = header.index + header[0].indexOf('[') + 1;
    for (const comment of header[1].matchAll(JSON_STRING)) {
      comment.index += start;
      comment[0] = JSON.parse(comment[0]);
      yield comment;
    }
  }
}

export function* comments(file, text) {
  if (file.endsWith('.json')) {
    yield* jsonComments(file, text);
  } else if (file.endsWith('.html') || file.endsWith('.svg')) {
    yield* text.matchAll(MARKUP_COMMENT);
    for (const section of text.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
      const start = section.index + section[0].indexOf('>') + 1;
      for (const comment of comments(section[1] === 'script' ? '.js' : '.css', section[2])) {
        comment.index += start;
        yield comment;
      }
    }
  } else if (file.endsWith('.css')) {
    for (const token of text.matchAll(STYLE_TOKENS)) if (token[0].startsWith('/*')) yield token;
  } else if (file.endsWith('.py')) {
    for (const token of text.matchAll(PYTHON_TOKENS)) {
      if (token[0].startsWith('#') || /^(?:"""|''')/.test(token[0])) yield token;
    }
  } else if (/\.ya?ml$/.test(file)) {
    for (const token of text.matchAll(YAML_TOKENS)) if (token[0].startsWith('#')) yield token;
  } else {
    yield* scriptComments(text);
  }
}

const DIAGNOSTIC_CALL = /(?:\bnew\s+(?:[A-Z]\w*)?Error|\b(?:warn|fault|console\.(?:error|warn|log|info)))\s*\(\s*$/;
const CONTINUED_MESSAGE = /^\s*\+\s*$/;

export function* diagnostics(text) {
  let end = 0;
  let isMessage = false;
  for (const token of text.matchAll(SCRIPT_TOKENS)) {
    const literal = /^["'`]/.test(token[0]);
    const before = text.slice(end, token.index);
    end = token.index + token[0].length;
    isMessage = literal && (DIAGNOSTIC_CALL.test(before) || (isMessage && CONTINUED_MESSAGE.test(before)));
    if (isMessage) {
      token[0] = token[0].slice(1, -1).replace(/\$\{[^}]*\}/g, slot => slot.replace(/[^\n]/g, 'x'));
      yield token;
    }
  }
}
