// The page whole: its head (title, description, the icon, the stylesheets, the words the script reads, the scripts),
// the skip link (the first stop), the family's bar, the sprite, the hero, the list's five groups, the foot and About this page.
import { renderNoticeHost } from '../../../../shared/views/windows/notice.mjs';
import { GROUP_VERSIONS, STATE_AHEAD, STATE_GONE, STATE_RENAMED, STATE_UNDATED } from '../../../../cloudsunset/chronology/register-vocabulary.mjs';
import { webSearchDatedEntryWords } from '../../../../../scripts/build/web-search-words.mjs';
import { CONFIG } from '../../../../cloudsunset/build/config.mjs';
import { ANCHORS, ENTRIES, RENAMES, VERSIONS } from '../../build/content.mjs';
import { MONTHS, SPAN, WINDOW_START, compare, frac } from '../../build/dates.mjs';
import { drawing } from '../../../../cloudsunset/build/drawings.mjs';
import { familyIcons, iconFor } from '../../../../cloudsunset/build/icons.mjs';
import { lab, raw, used, word } from '../../../../cloudsunset/build/locales.mjs';
import { FAMILY, PAGE } from '../../../../cloudsunset/build/paths.mjs';
import { WEB_SEARCH_ENABLED } from '../../../../shared/views/sources/web-search-config.mjs';
import { bar } from '../../../../../scripts/build/bar.mjs';
import { renderHero } from '../../../../cloudsunset/views/scene/hero.mjs';
import { renderSearch } from '../../../../cloudsunset/views/register/search.mjs';
import { renderEntryContext } from '../../../../cloudsunset/views/register/entry-context.mjs';
import { groupHead, renderQuarters, renderSchedules, renderSince, renderVersions, renderYears } from '../../../../cloudsunset/views/register/entry-groups.mjs';
import { renderRows } from '../entry-row/entry-row.mjs';
import { renderShutDownLine } from '../../../../cloudsunset/views/register/shut-down-line.mjs';
import { renderFoot } from '../../../../cloudsunset/views/foot.mjs';
import { renderAbout } from '../about/about.mjs';

// the words the script writes, keyed as it reads them: its name, the key, the form
const SCRIPT_WORDS = [['ends', 'row.ends', 'one'], ['ended', 'status.ended', 'one'], ['periodEnds', 'group.ends', 'one'],
  ['periodEnded', 'group.ended', 'one'], ['inOneDay', 'days.left', 'one'],
  ['inDays', 'days.left', 'many'], ['goneBy', 'group.goneBy', 'one'],
  ['foundOne', 'search.found', 'one'], ['foundMany', 'search.found', 'many'], ['none', 'search.none', 'one'],
  ['asOf', 'announce.asOf', 'one'], ['day', 'date.day', 'one'], ['monthYear', 'date.monthYear', 'one'],
  ['range', 'date.range', 'one']];
// the script's words are written as JSON in ASCII alone: a quote, a backslash and the five controls with a letter by
// their letter, every other control and every character past ASCII as \uXXXX (lowercase, four digits, a code unit
// each)
const ESCAPES = { '"': '\\"', '\\': '\\\\', '\n': '\\n', '\r': '\\r', '\t': '\\t', '\b': '\\b', '\f': '\\f' };
const ESCAPED = /["\\\u0000-\u001f<\u0080-￿]/g;
const HEX = 16, HEX_DIGITS = 4;

// a string as the script's JSON writes it
const jsonString = (s) => '"' + s.replace(ESCAPED, (ch) => ESCAPES[ch] ?? '\\u' + ch.charCodeAt(0).toString(HEX).padStart(HEX_DIGITS, '0')) + '"';

// the script's JSON: a space after each comma and colon, every character past ASCII escaped
function scriptJson(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return jsonString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return '[' + value.map(scriptJson).join(', ') + ']';
  return '{' + Object.entries(value).map(([k, v]) => `${jsonString(k)}: ${scriptJson(v)}`).join(', ') + '}';
}

// A row without artwork uses a letter tile.
function entryIcons() {
  const files = familyIcons();
  const items = [...ENTRIES, ...VERSIONS, ...RENAMES];
  return new Map(items.map(entry => [entry.id, iconFor(entry, files)]).filter(([, icon]) => icon));
}

// What the script reads: the window, the day of the check (the page opens at it), the settings it shares with the
// build, every end date, the quarters, and its words.
function scriptWords(checkedOn, standing) {
  const words = {
    start: WINDOW_START, span: SPAN, checkedOn, months: [...MONTHS],
    near: CONFIG.nearDays, mid: CONFIG.midDays, next: CONFIG.nextShown, nightShare: CONFIG.nightShare,
    ends_all: [...standing.datedEnds].sort(compare),
    groups: standing.groups.map((g) => ({ id: g.id, first: g.first, last: g.last })),
    keys: { ends: 'row.ends', ended: 'status.ended', periodEnds: 'group.ends', periodEnded: 'group.ended' },
    anchors: { ...ANCHORS },
  };
  for (const [name, key, form] of SCRIPT_WORDS) words[name] = raw(key, form);
  if (WEB_SEARCH_ENABLED) {
    words.webSearch = Object.fromEntries(webSearchDatedEntryWords().map(key => [key, raw(key)]));
  }
  return scriptJson(words);
}

function page(checkedOn, standing, icons = entryIcons(), buildStamp) {
  const rows = (items) => renderRows(items, { checkedOn, icons });
  const deferredRows = (items) => renderRows(items, { checkedOn, icons, deferArtwork: true });
  const style = `--now-t:${frac(checkedOn)};--share:${standing.share};--rise-f:${standing.rise};--night:${standing.night}`;
  return `<!DOCTYPE html>
<html lang="en" data-product="${CONFIG.product}" style="${style}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${word('site.title')}</title>
<meta name="description" content="${word('site.description')}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${FAMILY}logos/cloud-sunset.svg">
<link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="cloudsunset.css">
<script type="application/json" id="sunset-words">${scriptWords(checkedOn, standing)}</script>
<script src="../family/sound/press.js" defer></script>
<script src="sunset.js" defer></script>
</head>
<body>
${lab('site.skip', { tag: 'a', attrs: ' class="skip-link" href="#register"' })}
<header>${bar(PAGE, { used })}</header>
${drawing('sprite')}

<main>
${renderHero(checkedOn, standing)}
${renderSearch()}

<div id="register">
${renderEntryContext()}
<section class="sec sec-ends" id="${STATE_AHEAD}" aria-labelledby="${STATE_AHEAD}-title">
${groupHead(STATE_AHEAD, 'status.endDateSet', 'meaning.endDateSet', drawing('group-ends'))}
<div class="sec-body">
${renderQuarters(standing, rows, checkedOn)}
</div>
</section>

<section class="sec sec-nnc" id="${STATE_UNDATED}" aria-labelledby="${STATE_UNDATED}-title">
${groupHead(STATE_UNDATED, 'status.noNewCustomers', 'meaning.noNewCustomers', drawing('group-undated'))}
<div class="sec-body">${renderSince(standing, rows)}</div>
</section>

<section class="sec sec-gone" id="${STATE_GONE}" aria-labelledby="${STATE_GONE}-title">
${groupHead(STATE_GONE, 'status.ended', 'meaning.shutDown', drawing('group-shut-down'))}
<div class="sec-body">
${renderShutDownLine()}
${renderYears(standing, deferredRows)}
</div>
</section>

<section class="sec sec-renamed" id="${STATE_RENAMED}" aria-labelledby="${STATE_RENAMED}-title">
${groupHead(STATE_RENAMED, 'status.renamed', 'meaning.renamed', drawing('group-renamed'))}
<div class="sec-body">${rows(standing.renamed)}</div>
</section>

<section class="sec sec-versions" id="${GROUP_VERSIONS}" aria-labelledby="${GROUP_VERSIONS}-title">
${groupHead(GROUP_VERSIONS, 'group.versions', 'meaning.versions', drawing('group-versions'), renderSchedules())}
<div class="sec-body">${renderVersions(standing, rows, checkedOn)}</div>
</section>
</div>
</main>

${renderFoot(buildStamp)}
${renderAbout()}
${renderNoticeHost(key => word(key))}
</body>
</html>
`;
}

export { entryIcons, page };
