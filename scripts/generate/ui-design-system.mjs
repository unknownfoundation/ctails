// Render repository-only design references using the public build's styles and registered render modules.
//   node scripts/generate/ui-design-system.mjs
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSourceFiles } from '../repository/source-files.mjs';
import { escapeHtml as escape } from '../build/escape.mjs';
import { readRawWord } from '../../src/cloudsoup/build/locales.mjs';
import { PUBLIC_PRODUCTS, ROOT } from '../build/places.mjs';
import { code, parseSource, prose, rule, table } from './design-system/source.mjs';
import { renderTokens, tokenContext } from './design-system/tokens.mjs';
import { controlMinimum } from './design-system/control-targets.mjs';
import { readRawWord as systemWord } from '../../src/apps/system/build/locales.mjs';
import { BUTTON_FAMILIES } from '../../src/apps/system/components/base/button/button-families.mjs';
import { specimenStyles } from './design-system/specimen-styles.mjs';
import { embeddedAssets } from './design-system/assets.mjs';
import { familySpecimens } from './design-system/family-specimens.mjs';
import { soupSpecimens } from './design-system/soup-specimens.mjs';
import { balloonSpecimens } from './design-system/balloon-specimens.mjs';
import { forestSpecimens } from './design-system/forest-specimens.mjs';
import { sunsetSpecimens } from './design-system/sunset-specimens.mjs';

import { TABLE_DIMENSIONS_STYLE } from '../../src/cloudforest/views/document-head.mjs';
import { SCREEN_CLASSES } from '../../src/cloudforest/build/config.mjs';
import { phoneDialogOf, screenClassOf } from '../../src/cloudforest/managers/scene/screen-class.mjs';

const references = {
  family: familySpecimens, cloudsoup: soupSpecimens, cloudballoon: balloonSpecimens,
  cloudforest: forestSpecimens, cloudsunset: sunsetSpecimens,
};
const designSystemSites = Object.freeze(Object.keys(references));
const documentPath = site => `docs/${site}/ui-design-system`;
const DESKTOP_WIDTH = 1440;
const PHONE_WIDTH = 360;
const CONTROL_WIDTH = 320;
const CONTROL_FRAME_HEIGHT = 96;
const widths = { both: [DESKTOP_WIDTH, PHONE_WIDTH], desktop: [DESKTOP_WIDTH], phone: [PHONE_WIDTH], control: [CONTROL_WIDTH] };
const jsonText = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const productName = product => `${readRawWord('masthead.cloud')} ${readRawWord('bar.products.' + product)}`;
const sourceOf = site => documentPath(site) + '.source.md';
function specimen({ root, site, assets, specimens, context }, argument) {
  const [reference, label] = argument.split(' | ');
  const [module, list, dress] = reference.split(' ');
  if (!label || !list) throw new Error('A specimen needs a module, named states and a label');
  if (![undefined, 'all', ...PUBLIC_PRODUCTS].includes(dress)) throw new Error(`Unknown product ${dress}`);
  if (!Object.hasOwn(references[site], module) || !openSourceFiles(root).hasPath(module)) throw new Error(`Unknown render module ${module}`);
  const registered = references[site][module];
  const owner = /^src\/apps\/(cloud[a-z]+)\//.exec(module)?.[1];
  const products = dress === 'all' ? PUBLIC_PRODUCTS : [dress ?? owner ?? 'cloudsoup'];
  if (owner && products.some(product => product !== owner)) throw new Error(`Render module ${module} belongs to ${owner}`);
  const figures = list.split(',').flatMap(state => {
    if (!Object.hasOwn(registered, state)) throw new Error(`Unknown state ${state} for ${module}`);
    return products.flatMap(product => {
      const config = registered[state](product);
      if (!config.markup || typeof config.markup !== 'string') throw new Error(`${module} ${state} rendered no markup`);
      const style = config.style ?? product;
      const css = assets.stylesheet(style);
      const title = [label, productName(product), state.replaceAll('-', ' ')].filter(Boolean).join(' · ');
      const control = config.control && controlMinimum(context, product, config.control, css);
      const visualState = state.split('-').find(part => ['hover', 'pressed', 'focus', 'disabled'].includes(part));
      const base = config.base ?? `${product}/index.html`;
      const patches = config.patches?.map(patch => patch.html === undefined ? patch :
        { ...patch, html: assets.markup(patch.html, base) });
      const index = specimens.push({ ...config, style, control, product, visualState, ...(product==='cloudforest' && {rootStyle:TABLE_DIMENSIONS_STYLE}), title: escape(title),
        markup: assets.markup(config.markup, base), patches }) - 1;
      return widths[config.width ?? 'control'].map(width => {
        const height = typeof config.height === 'number' ? config.height : config.height?.[width];
        const caption = [productName(product), state.replaceAll('-', ' '), width === CONTROL_WIDTH ? '' : `${width} px`].filter(Boolean).join(' · ');
        const screenClass=product==='cloudforest'?` data-screen-class="${screenClassOf(width,SCREEN_CLASSES)}"`:'';
        const dialog=product==='cloudforest' && phoneDialogOf(width,SCREEN_CLASSES.phone.dialogs);
        const dialogAttr=dialog?` data-phone-dialog="${dialog}"`:'';
        return `<figure${screenClass}${dialogAttr} class="specimen${width === DESKTOP_WIDTH ? ' wide' : ''}" data-module="${module}" data-state="${state}" data-product="${product}" data-specimen="${index}"><figcaption><strong>${escape(caption)}</strong>${control
          ? `<output data-target="${control.token}" data-floor="${control.floor}">${code(control.token)} · ${control.value} px token minimum · ${control.floor} px floor</output>`
          : config.measure ? `<output data-floor="${config.measure.floor}">${config.measure.floor} px height floor</output>` : ''}</figcaption><div class="frame-scroll"${width === DESKTOP_WIDTH ? ' tabindex="0" aria-label="Pan the desktop specimen"' : ''}><iframe title="${escape(title)}" width="${width}" height="${height ?? CONTROL_FRAME_HEIGHT}" loading="lazy" sandbox="allow-same-origin"></iframe></div></figure>`;
      });
    });
  });
  return `<div class="specimen-group"><p class="specimen-name">${escape(label)}</p><div class="specimen-sets">${figures.join('\n')}</div></div>`;
}

function buttonFamilyTable(product) {
  const names = BUTTON_FAMILIES[product];
  if (!names) throw new Error('Unknown button family ' + product);
  return `<div class="table-wrap"><table data-button-family><thead><tr><th scope="col">${escape(productName(product))}</th></tr></thead><tbody>
${Object.values(names).map(name => `<tr><th scope="row">${escape(systemWord(name))}</th></tr>`).join('\n')}
</tbody></table></div>`;
}

function renderSection(section, rendering) {
  const blocks = [];
  for (let i = 0; i < section.blocks.length; i++) {
    const block = section.blocks[i];
    const draw = ({ kind, lines, argument }) => {
      if (kind === 'prose') return prose(lines);
      if (kind === 'tokens') return renderTokens(rendering.context, argument);
      if (kind === 'specimen') return specimen(rendering, argument);
      if (kind === 'button-family') return buttonFamilyTable(argument);
      if (kind === 'rule') return rule(rendering.root, sourceOf(rendering.site), argument);
      throw new Error(`Unknown directive ${kind}`);
    };
    const checked = entry => {
      try { return draw(entry); } catch (error) { throw new Error(`${entry.at}: ${error.message}`, { cause: error }); }
    };
    if (block.kind !== 'rule') blocks.push(checked(block));
    else {
      const rows = [checked(block)];
      while (section.blocks[i + 1]?.kind === 'rule') rows.push(checked(section.blocks[++i]));
      blocks.push(table(['Rule', 'Evidence'], rows));
    }
  }
  return `<section id="${section.id}" aria-labelledby="${section.id}-heading"><h2 id="${section.id}-heading">${escape(section.title)}</h2>\n${blocks.join('\n')}\n</section>`;
}

function renderDesignSystems(root = ROOT, sites = designSystemSites) {
  return sites.map(site => {
    const path = sourceOf(site);
    const { title, sections } = parseSource(path, readFileSync(join(root, path), 'utf8'));
    const rendering = { root, site, assets: embeddedAssets(root), specimens: [], context: tokenContext(root, site) };
    const { assets, specimens } = rendering;
    const body = sections.map(section => renderSection(section, rendering)).join('\n');
    const folder = join(root, 'scripts/generate/design-system');
    const styles = Object.fromEntries([...assets.styles].map(([product, css]) => [product, specimenStyles(css)]));
    const navigation = sections.map(({ id, title: name }) => `<li><a href="#${id}">${escape(name)}</a></li>`).join('');
    const csp = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'";
    const html = `<!doctype html>
<!-- Generated by scripts/generate/ui-design-system.mjs from ${path}. -->
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${escape(title)}</title>
<style id="specimen-fonts">${assets.fonts}</style>
<style>${readFileSync(join(folder, 'document.css'), 'utf8')}</style>
</head>
<body><a class="skip" href="#main">Skip to the sections</a>
<header><h1>${escape(title)}</h1></header>
<div class="document"><nav aria-label="Sections"><ul>${navigation}</ul></nav><main id="main">
${body}
<details><summary>Font licences</summary><pre>${escape(assets.fontLicence)}</pre></details>
</main></div>
<script id="specimen-data" type="application/json">${jsonText({ assets: Object.fromEntries(assets.addresses), styles, specimens, frameStyle: readFileSync(join(folder, 'frame.css'), 'utf8') })}</script>
<script>${readFileSync(join(folder, 'frame.js'), 'utf8')}</script>
</body></html>
`;
    return { path: documentPath(site) + '.html', html };
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length > 2) {
    console.error('usage: node scripts/generate/ui-design-system.mjs');
    process.exitCode = 2;
  } else {
    try {
      const pages = renderDesignSystems();
      for (const { path, html } of pages) writeFileSync(join(ROOT, path), html);
      console.log(`ui-design-system: ${pages.length} pages generated`);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}

export { designSystemSites, renderDesignSystems };
