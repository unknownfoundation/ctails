// The sound catalogue is checked against the names in each delivered script.
const TABLE = /SOUNDS = \{/;
const SETTINGS = /const SETTINGS = (\{.*\});/;

// the top-level keys of an object literal that opens at `open` in src
function keysAt(src, open) {
  let depth = 0, end = open;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) { end = i; break; }
  }
  const body = src.slice(open + 1, end);
  const names = []; let d = 0, token = '', fresh = true, inLine = false, inBlock = false, quote = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i], two = body.slice(i, i + 2);
    if (inLine) { if (ch === '\n') inLine = false; continue; }
    if (inBlock) { if (two === '*/') { inBlock = false; i++; } continue; }
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; continue; }
    if (two === '//') { inLine = true; i++; continue; }
    if (two === '/*') { inBlock = true; i++; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{' || ch === '(' || ch === '[') { d++; continue; }
    if (ch === '}' || ch === ')' || ch === ']') { d--; continue; }
    if (d > 0) continue;
    if (fresh) {
      if (/[A-Za-z0-9_$]/.test(ch)) { token += ch; continue; }
      if (token && (ch === ':' || ch === ',')) { names.push(token); token = ''; fresh = ch === ','; continue; }
      if (/\s/.test(ch)) continue;
      token = ''; fresh = false; continue;
    }
    if (ch === ',') fresh = true;
  }
  if (token) names.push(token);
  return names;
}
// the names of the sounds a script holds
export function readSoundNames(src) {
  const t = src.search(TABLE);
  if (t >= 0) return keysAt(src, src.indexOf('{', t));
  const s = SETTINGS.exec(src);
  return s ? Object.keys(JSON.parse(s[1]).sounds || {}) : [];
}
