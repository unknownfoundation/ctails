// Keep CSS and inline shorthands on the family motion scale and limit system preference reads to the named controls.
// CSS timing and literal .style.animation and .style.transition assignments use aliases declared
// in family or product stylesheets and token JSON. Example CSS is checked against the family scale.
// Example aliases cannot supply live timing. Other JavaScript style APIs and computed assignments
// are outside the alias scan. The preference scan also reads SVG, HTML, JSON and Markdown.
//   node scripts/check/motion-tokens.mjs [<site>] [--root=<folder>]
import { join } from 'node:path';
import { openSourceFiles } from '../repository/source-files.mjs';
import { APPS, ROOT, read, rel, report, walk } from './lib.mjs';

const FAMILY_SCOPE = Symbol('family');
const EXAMPLE_SCOPE = Symbol('example');
const SCALE = 'src/family/tokens/scale.tokens.json';
const PREFERENCE = new RegExp(['prefers', 'reduced', 'motion'].join('-') + '|reduced[ -]?motion', 'i');
// The lantern needs a motion opt-out while its fireflies loop. Both guides embed the same stylesheet.
const LANTERN_PREFERENCE_SOURCES = new Set([
  'src/apps/cloudforest/components/table/pile/pile.css',
  'docs/cloudforest/ui-design-system.html',
  'docs/family/ui-design-system.html',
]);
const LANTERN_PREFERENCE =
  '@media (prefers-reduced-motion: no-preference) { .lantern { --firefly-motion: drift; } }';
const SOURCE = /\.(?:css|js|mjs|svg|html|json|md)$/;
const DECLARATION = /(?:^|(?<=[;{]))\s*(--[\w-]+|(?:-webkit-)?(?:animation|transition)(?:-[\w-]+)?)\s*:\s*([^;{}]+)/gm;
const INLINE_ASSIGNMENT = /\.style\.(animation|transition)\s*=(?!=)\s*([^;\r\n]+)/g;
const STYLE_LITERAL = /^(["'`])([^"'`]*)\1$/;
const TIMING = /(?<![\w-])(?:-?(?:\d*\.)?\d+(?:ms|s)\b|(?:ease(?:-in(?:-out)?|-out)?|linear|step-start|step-end)\b(?!-)|(?:cubic-bezier|steps|linear)\s*\()/i;
const REFERENCE = /var\(\s*(--[\w-]+)/g;
const INACTIVE = /^(?:none|initial|inherit|unset|revert(?:-layer)?)(?:\s*!important)?$/;
const TIMING_PROPERTY = /-(duration|delay|timing-function)$/;

function timingParts(value) {
  let depth = 0;
  let start = 0;
  const parts = [];
  for (let index = 0; index < value.length; index++) {
    const symbol = value[index];
    if (symbol === '(') depth++;
    if (symbol === ')') depth--;
    if (symbol === ',' && !depth) {
      parts.push(value.slice(start, index).trim());
      start = index + 1;
    }
  }
  return [...parts, value.slice(start).trim()];
}

function trackTiming(name, allowed, aliases, seen = new Set()) {
  if (allowed.has(name)) return true;
  if (seen.has(name)) return false;
  const values = aliases.get(name) ?? [];
  return values.length > 0 && values.every(value => !TIMING.test(value) &&
    [...value.matchAll(REFERENCE)].some(([, reference]) => trackTiming(reference, allowed, aliases, new Set([...seen, name]))));
}

function findTimingProblem({ property, value }, { durations, easings, aliases }) {
  if (TIMING.test(value)) return 'uses raw timing';
  const kind = TIMING_PROPERTY.exec(property)?.[1];
  if (!kind && !/^(?:-webkit-)?(?:animation|transition)$/.test(property)) return null;
  for (const part of timingParts(value)) {
    if (INACTIVE.test(part)) continue;
    const references = [...part.matchAll(REFERENCE)].map(([, name]) => name);
    const tracesTo = allowed => references.some(name => trackTiming(name, allowed, aliases));
    if (kind !== 'timing-function' && !tracesTo(durations)) return 'has no family duration';
    if ((!kind || kind === 'timing-function') && !tracesTo(easings)) return 'has no family easing';
  }
  return null;
}

const findings = [];
const durations = new Set();
const easings = new Set();
const aliasesByScope = new Map();
const declarations = [];
const sources = ['src/family', 'docs', 'tests', 'scripts', ...APPS.map(app => 'src/apps/' + app)]
  .flatMap(folder => walk(join(ROOT, folder), name => SOURCE.test(name)));

function rememberAlias({ scope, name, value }) {
  if (!aliasesByScope.has(scope)) aliasesByScope.set(scope, new Map());
  const aliases = aliasesByScope.get(scope);
  if (!aliases.has(name)) aliases.set(name, []);
  aliases.get(name).push(value);
}

function resolveProductAliases(product) {
  const aliases = new Map(aliasesByScope.get(FAMILY_SCOPE));
  for (const [name, values] of aliasesByScope.get(product) ?? []) {
    aliases.set(name, [...(aliases.get(name) ?? []), ...values]);
  }
  return aliases;
}

for (const file of sources) {
  const source = read(file);
  const path = rel(file);
  const product = /^src\/apps\/([^/]+)\//.exec(path)?.[1];
  const scope = path.startsWith('src/family/') ? FAMILY_SCOPE : product ?? EXAMPLE_SCOPE;

  // OX.19 and OX.20 share one opt-out for the Forest card flights.
  let preferenceSource = path === 'src/apps/cloudforest/features/table-motion.mjs' ?
    source.replace("return window.matchMedia('(prefers-reduced-motion: reduce)').matches;", '') :
    path==='tests/table/table-motion.test.mjs' ? source.replace("{name:'prefers-reduced-motion',value:'reduce'}",'') : source;
  if (LANTERN_PREFERENCE_SOURCES.has(path)) {
    preferenceSource = preferenceSource.replaceAll('\\n', ' ').replace(/\s+/g, ' ').replace(LANTERN_PREFERENCE, '');
  }
  if (path === 'tests/look/night-remarks.test.mjs') {
    // The browser test selects the preference to observe both sides of the lantern rule.
    preferenceSource = preferenceSource.replace("{ name: 'prefers-reduced-motion', value }", '');
  }
  if (path === 'tests/frames/compare-profiles.mjs') {
    // The frames comparison selects the preference to capture each profile.
    preferenceSource = preferenceSource.replace("['forced-colors','prefers-reduced-motion','prefers-color-scheme'].includes(row.feature)", '');
  }
  if (path === 'tests/frames/media-boundaries.mjs') {
    // The frames comparison finds the preference query in delivered CSS to choose its profiles.
    preferenceSource = preferenceSource.replace("['forced-colors', 'prefers-reduced-motion', 'prefers-color-scheme']", '');
  }
  if (path === 'tests/frames/declared-sample.mjs') {
    // The frames comparison finds the preference query in delivered CSS to choose its profiles.
    preferenceSource = preferenceSource.replace("row.feature === 'prefers-reduced-motion'", '')
      .replace("include(setup ?? home,PHONE_WIDTH,'reduced motion',{reduced:true});", '');
  }
  if (path === 'tests/frames/profile-capture.mjs') {
    // The frames comparison confirms the motion profile it selected.
    preferenceSource = preferenceSource.replace("matchMedia('(prefers-reduced-motion:reduce)').matches", '')
      .replace("{name:'prefers-reduced-motion',value:frame.reduced?'reduce':'no-preference'}", '');
  }
  if (path === 'tests/unit/frames/compare-profiles.test.mjs') {
    // The frames comparison selects the preference to capture each profile.
    preferenceSource = preferenceSource.replace('@media (prefers-reduced-motion: reduce) {}', '');
  }
  if (path !== 'scripts/check/motion-tokens.mjs' && PREFERENCE.test(preferenceSource)) {
    findings.push(`FR.06 ${path}: reads or describes a system motion preference`);
  }
  if (openSourceFiles(ROOT).isTokenFile(file)) {
    for (const { tokens = [] } of JSON.parse(source).items) {
      for (const { name, $value: value } of tokens) {
        if (!name) continue;
        if (path === SCALE && /^--d-/.test(name)) durations.add(name);
        else if (path === SCALE && /^--e-/.test(name)) easings.add(name);
        else rememberAlias({ scope, name, value });
      }
    }
  }
  if (/^src\/(?:apps|family)\/.*\.(?:js|mjs)$/.test(path)) {
    const script = source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\n]*/gm, '');
    for (const [, property, assignment] of script.matchAll(INLINE_ASSIGNMENT)) {
      const literal = STYLE_LITERAL.exec(assignment.trim())?.[2];
      if (literal === '') continue;
      if (literal === undefined || literal.includes('${')) {
        findings.push(`FR.07 ${path}: ${property} must declare its family timing with CSS variables`);
        continue;
      }
      declarations.push({ path, product, property, value: literal.trim() });
    }
  }
  if (!file.endsWith('.css')) continue;
  for (const [, property, value] of source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(DECLARATION)) {
    if (property.startsWith('--')) rememberAlias({ scope, name: property, value });
    else declarations.push({ path, product, property, value: value.trim() });
  }
}
for (const token of [...durations, ...easings]) {
  if ([...aliasesByScope.values()].some(aliases => aliases.has(token))) {
    findings.push(`FR.07 ${token} may only be defined in ${SCALE}`);
  }
}
const familyAliases = aliasesByScope.get(FAMILY_SCOPE) ?? new Map();
const productAliases = new Map(APPS.map(product => [product, resolveProductAliases(product)]));
for (const { path, product, property, value } of declarations) {
  const aliases = productAliases.get(product) ?? familyAliases;
  const problem = findTimingProblem({ property, value }, { durations, easings, aliases });
  if (problem) findings.push(`FR.07 ${path}: ${property}: ${value} ${problem}`);
}
report('motion-tokens', findings, [[sources.length, 'sources', 'the site source is missing'],
  [declarations.length, 'motion declarations', 'no site motion declarations were read'],
  [durations.size, 'family durations', 'the family motion scale is missing'],
  [easings.size, 'family easings', 'the family motion scale is missing']]);
