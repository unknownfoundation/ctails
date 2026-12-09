// Read token groups from the build inputs and render their values and checked pairings.
import { openSourceFiles } from '../../repository/source-files.mjs';
import { escapeHtml as escape } from '../../build/escape.mjs';
import { PUBLIC_PRODUCTS } from '../../build/places.mjs';
import { calculateContrastRatio, formatContrast } from '../../build/palette-contrast.mjs';
import { readRawWord } from '../../../src/cloudsoup/build/locales.mjs';
import { code, row, table } from './source.mjs';

const scale = 'src/family/tokens/scale.tokens.json';
const components = 'src/family/tokens/components.tokens.json';
const interactions = 'src/family/tokens/interaction.tokens.json';
const palettes = 'src/family/tokens/palettes.tokens.json';
const TEXT_CONTRAST = 4.5;
const MARK_CONTRAST = 3;
const ROOT_FONT_PX = 16;
const rootSelector = ':root';
const readTokens = (root, path) => JSON.parse(openSourceFiles(root).readFile(path, 'utf8')).items.filter(block => block.tokens);
const select = (registry, match) => registry.flatMap(block => block.tokens.filter(token => token.name && match(token.name)).map(token => ({ ...token, selector: block.selector, media: block.media })));
const names = (...wanted) => name => wanted.includes(name);
const productSelector = site => `[data-product="${site}"]`;
const title = site => `${readRawWord('masthead.cloud')} ${readRawWord('bar.products.' + site)}`;

const pair = (ink, ground, floor = TEXT_CONTRAST) => ({ ink, ground, floor });
const palettePairs = [
  pair('--ink', '--ground'), pair('--ink-soft', '--ground'), pair('--link', '--ground'), pair('--focus', '--ground', MARK_CONTRAST),
  pair('--card-ink', '--raised'), pair('--card-soft', '--raised'), pair('--card-link', '--raised'), pair('--card-focus', '--raised', MARK_CONTRAST),
  pair('--card-soft', '--well'), pair('--card-ink', '--sheet'),
  ...['act', 'here', 'right', 'wrong', 'warn', 'picked', 'verdict-right', 'verdict-wrong'].map(role => pair(`--${role}-ink`, `--${role}`)),
  pair('--stamp-ink', '--stamp', MARK_CONTRAST), pair('--shadow', '--ground', MARK_CONTRAST),
];
const componentPairs = [
  pair('--fam-ink', '--fam-bg'), pair('--fam-here-ink', '--fam-here'), pair('--fam-focus', '--fam-bg', MARK_CONTRAST),
  pair('--ft-ink', '--ft-bg'), pair('--ft-link', '--ft-bg'), pair('--ft-btn-ink', '--ft-btn'), pair('--ft-focus', '--ft-bg', MARK_CONTRAST),
];
const soupPairs = [
  pair('--ink', '--yellow'), pair('--paper', '--green'), pair('--paper', '--plate-blue'), pair('--paper', '--vermilion'),
  ...['yellow', 'green', 'blue', 'rose'].map(role => pair('--ink', `--${role}-screen`)),
  ...['green', 'plate-blue', 'rose', 'ochre'].map(role => pair(`--${role}`, '--paper', MARK_CONTRAST)),
];
const usualGround = {
  '--edge': '--ground', '--card-edge': '--raised', '--act-edge': '--ground', '--card-act-edge': '--raised',
  '--sign-what': '--ground', '--sign-when': '--ground', '--sign-which': '--ground', '--sign-how': '--ground',
  '--bar': '--bar-track', '--bar-late': '--bar-track', '--picked-edge': '--picked', '--fam-line': '--fam-bg',
  '--fam-hover': '--fam-bg', '--fam-disc': '--fam-here', '--ft-btn-edge': '--ft-bg',
  '--dim': '--ground', '--well': '--raised', '--sheet-well': '--sheet', '--card-backing': '--raised',
};

function tokenContext(root, site) {
  const family = [scale, palettes, components, interactions].flatMap(path => readTokens(root, path));
  const own = site === 'family' ? [] : readTokens(root, `src/apps/${site}/${site}.tokens.json`);
  return { root, site, family, own };
}

function valuesAt(context, product, selector = rootSelector) {
  const applies = block => !block.media && [rootSelector, '[data-product]', productSelector(product), selector].includes(block.selector);
  return new Map(select([...context.family, ...context.own].filter(applies), () => true).map(token => [token.name, token.$value]));
}

function resolveToken(values, name, chain = []) {
  if (chain.includes(name) || !values.has(name)) throw new Error(`Unknown or circular token ${[...chain, name].join(' → ')}`);
  return values.get(name).replace(/var\((--[\w-]+)\)/g, (_, ref) => resolveToken(values, ref, [...chain, name]));
}

function pixels(expression) {
  const sum = /^calc\((.+) \+ (.+)\)$/.exec(expression);
  if (sum) return pixels(sum[1]) + pixels(sum[2]);
  const length = /^([\d.]+)(px|rem)$/.exec(expression);
  if (!length) throw new Error(`Expected a length in px or rem, received ${expression}`);
  return Number(length[1]) * (length[2] === 'rem' ? ROOT_FONT_PX : 1);
}

function colourTable(tokens, context, products, pairs) {
  if (!tokens.length) throw new Error('The palette group has no tokens');
  const shown = new Set(tokens.map(token => token.name));
  const rows = tokens.map(token => {
    const product = products.find(site => token.selector.startsWith(productSelector(site))) ?? context.site;
    const values = valuesAt(context, product, token.selector);
    const name = token.name;
    const uses = pairs.filter(({ ink, ground }) => ink === name || (ground === name && !shown.has(ink))).map(pairing => {
      const ink = resolveToken(values, pairing.ink);
      const ground = resolveToken(values, pairing.ground);
      const measured = calculateContrastRatio(ink, ground);
      if (!Number.isFinite(measured) || measured < pairing.floor) {
        throw new Error(`${product} ${pairing.ink} on ${pairing.ground}: ${measured.toFixed(2)}:1 is below ${pairing.floor}:1`);
      }
      return { ground: pairing.ground, ink: pairing.ink, measured };
    });
    if (!uses.length) uses.push({ ground: usualGround[name] ?? (context.site === 'family' ? '--ground' : '--paper') });
    const samples = uses.map(({ ground, ink = name, measured }) => {
      const colour = resolveToken(values, ink);
      const under = resolveToken(values, ground);
      return `<span class="swatch-use"><span class="token-swatch" aria-hidden="true" style="background:${escape(under)}"><i style="background:${escape(colour)}"></i></span>${ink === name ? '' : code(ink) + ' on '}${code(ground)}${measured === undefined ? '' : ` ${formatContrast(measured)}:1`}</span>`;
    });
    return row([code(name), escape(title(product)), samples.join(' '), code(token.$value)], ` data-token="${escape(name)}"`);
  });
  return table(['Token', 'Product', 'Ground and contrast', 'Value'], rows);
}

function tokenTable(tokens, context, swatches = false) {
  if (!tokens.length) throw new Error('The token group has no values');
  return table(['Token', 'Scope', 'Value', 'Resolved value', 'Use'], tokens.map(token => {
    let resolved = token.$value;
    if (token.$value.includes('var(')) {
      const product = PUBLIC_PRODUCTS.find(site => token.selector.startsWith(productSelector(site))) ?? context.site;
      const values = valuesAt(context, product, token.selector);
      if (!token.media && [...token.$value.matchAll(/var\((--[\w-]+)\)/g)].every(([, name]) => values.has(name))) {
        resolved = resolveToken(values, token.name);
      }
    }
    const value = /^(?:[\d.]+)(?:px|rem)$/.test(resolved) ? `${pixels(resolved)} px` : resolved;
    const swatch = swatches && /^(?:#|rgba?\(|hsla?\(|color-mix\()/i.test(resolved)
      ? `<span class="token-swatch" aria-hidden="true" style="background:${escape(resolved)}"></span> ` : '';
    return row([code(token.name), escape(token.media ?? token.selector), code(token.$value), swatch + escape(value), escape(token.$description ?? '')], ` data-token="${escape(token.name)}"`);
  }));
}

function typeTable(context) {
  const steps = select(context.family, name => /^--t-\d$/.test(name));
  const words = ['search.label', 'search.clear', 'areas.heading', 'panel.facts', 'panel.choosing', 'common.close', 'masthead.cloud'];
  const rows = [];
  for (const product of PUBLIC_PRODUCTS) {
    const values = valuesAt(context, product);
    for (const [i, step] of steps.entries()) {
      const body = i < 2;
      const face = body ? '--face-text' : '--face-head';
      const weight = body ? '--text-w' : '--w-head';
      const leading = body ? '--lh-text' : '--lh-tight';
      const css = [
        ['font-family', face], ['font-weight', weight], ['font-size', step.name], ['line-height', leading],
      ].map(([property, name]) => `${property}:${resolveToken(values, name)}`).join(';');
      rows.push(row([code(step.name), escape(title(product)),
        `<span data-type-step="${step.name}" style="${escape(css)}">${escape(readRawWord(words[i]))}</span>`,
        ...[face, weight, step.name, leading].map(name => `${code(name)} ${escape(name === step.name ? `${pixels(resolveToken(values, name))} px` : resolveToken(values, name))}`),
      ], ` data-token="${step.name}"`));
    }
  }
  return table(['Step', 'Product', 'Text', 'Face', 'Weight', 'Size', 'Leading'], rows);
}

function renderTokens(context, group) {
  const { root, site, family, own } = context;
  if (site === 'family') {
    const kinds = {
      spacing: () => tokenTable(select(family, name => /^(--s-\d|--r-[a-z\d]+|--heading-gap|--list-gap|--control-gap|--panel-padding|--window-row-gap|--section-gap|--reading-sheet-inset|--line|--family-hair|--underline|--ring-gap)$/.test(name)), context),
      type: () => typeTable(context),
      'type-roles': () => tokenTable(select(family, name => /^(--type-[a-z-]+|--lh-[a-z-]+|--measure|--text-w|--label-w)$/.test(name)), context),
      faces: () => tokenTable(select(readTokens(root, palettes), name => /^(--face-[a-z-]+|--w-head)$/.test(name)), context),
      motion: () => tokenTable(select(readTokens(root, scale), name => /^--[de]-/.test(name)), context),
      windows: () => tokenTable(select(family, name => /^--(?:sheet-|reading-sheet-|compact-sheet-|layer-|waiting-opacity|done-opacity|target-large)/.test(name)), context),
      palette: () => colourTable(select(readTokens(root, palettes), name => !/^(--face-|--w-head)/.test(name)), context, PUBLIC_PRODUCTS, palettePairs),
      'frame-colour': () => colourTable(select(readTokens(root, components).filter(block => block.selector !== rootSelector), name => /^--(?:fam-|ft-)/.test(name) && !/--ft-scene-room/.test(name)), context, PUBLIC_PRODUCTS, componentPairs),
      'frame-spacing': () => tokenTable(select(readTokens(root, components), names('--ft-scene-room', '--family-wordmark-narrow')), context),
    };
    if (Object.hasOwn(kinds, group)) return kinds[group]();
  }
  if (site === 'cloudsoup') {
    if (group === 'palette') return colourTable(select(own.filter(block => block.selector === rootSelector), names(
      '--yellow', '--green', '--plate-blue', '--vermilion', '--button-ring', '--yellow-screen', '--green-screen', '--blue-screen', '--vermilion-screen', '--blue', '--tint',
    )), context, [site], soupPairs);
    if (group === 'colour-roles') return tokenTable(select(own, name => /^(--cyc|--cycle-(?:light|text)|--sec-(?:plate|words|light|glyph))$/.test(name)), context);
    if (group === 'spacing') return tokenTable(select(own, name => /^--(?:gap-|item-column-|r-pill|overlap)/.test(name)), context);
    if (group === 'type') return tokenTable(select(own, name => /^--(?:face|w-heavy|w-text|w-strong|heading-leading|lh-head|track-)/.test(name)), context);
    if (group === 'controls') return tokenTable(select(own, name => /^(--(?:press|mark|focus|icon|row|menu|ul)-[a-z]+|--comparison-scrollbar)$/.test(name) && name !== '--icon-m'), context);
    if (group === 'phone') return tokenTable(select(own, name => /^--(?:q-|gutter|side-w|dur-open)/.test(name)), context);
  }
  if (['cloudballoon', 'cloudforest', 'cloudsunset'].includes(site)) {
    const colour = {
      cloudballoon: /^--(?:c-|main-)/,
      cloudforest: /^--(?:night|cloud$|gold|wood|bark$|paper|question-veil$|panel-shadow$|turn-light-color$|waiting-|what|when|which|how|ok$|no$|late$)/,
      cloudsunset: /^--(?:dusk$|band$|violet|coral|rose$|night-|row$|row-gone$|inset$|input|near|mid|far|plate-|track$)/,
    };
    const type = {
      cloudballoon: /^--fs-/,
      cloudforest: /^--(?:display$|text$|name-w$|table-card-name-size$|card-label-share$|game-label-min$)/,
      cloudsunset: /^--(?:t-|w-medium$|w-semi$)/,
    };
    const groups = {
      colour: colour[site],
      type: type[site],
      spacing: /^--(?:gutter$|page-edge$|page-max$|card-w$|row-pad$|row-line-h$|when-w$|hand-gap$|table-hand-width$|(?:default-)?card-width$)/,
      controls: /^--(?:main-|question-actions-h$|meter-corner$|tally-h$|btn-off$|row-knob$|group-knob$|thumb$|grab$|knob|cell-h$|tool$|tool-edge$|focus-|edge-play$)/,
      components: /^--(?:card-rim$|card-field-radius$|card-index-|card-caption-|card-collect-icon$|shadow-(?:lying|risen|flight)$|game-portrait$|seat-service-|icon-box$|register-icon-size$|foot-h$|ruler-h$|date-w$|bar-plus$|out-mark$|quiz-icons-w$)/,
      windows: /^--(?:sheet-corner$|sheet-max$|question-w$|window-shadow-on-wood$|dialog-room$|dur-open$)/,
      motion: /^--(?:dur-|clock-tick$|pool-a2$|ring-flatten$|ray$|joy-at$|peck-tilt$|peck-reach$|fly-away$)/,
    };
    if (Object.hasOwn(groups, group)) return tokenTable(select(own, name => groups[group].test(name)), context, group === 'colour');
  }
  throw new Error(`Unknown token group ${group}`);
}

export { pixels, renderTokens, resolveToken, tokenContext, valuesAt };
