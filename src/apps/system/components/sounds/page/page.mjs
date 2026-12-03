// The sheet of sounds whole (system/sounds.html): every sound of the four products, product by product in the bar's
// order, each played by name from its product's own script. The page holds no product's sound and no length of its
// own: it carries, for its script, each product's script with the --snd-* lengths of its stylesheet, how to measure,
// and the words the script writes.
import { T, raw } from '../../../build/locales.mjs';
import { aboutFoot } from '../../base/about/about.mjs';
import { FAMILY, LOGOS, STYLES, SCRIPT } from '../../../build/paths.mjs';
import { SOUNDS, product } from '../../../build/content.mjs';
import { MEASURE } from '../../../build/config.mjs';
import { drawing } from '../../../build/drawings.mjs';
import { scripts } from '../../../build/sounds.mjs';
import { tile } from '../tile/tile.mjs';

const SYSTEM = 'index.html';
const LOGO = '.svg';

function soundsPage() {
  const data = { products: scripts().map((s) => ({ id: s.product.id, api: s.product.api, script: s.address, tokens: s.tokens, silent: s.silent, method: s.product.method || '' })),
    measure: MEASURE, words: { level: raw('sounds.level'), unavailable: raw('sounds.unavailable'),
      negative: raw('number.negative'), silent: raw('sounds.silent') } };
  const parts = SOUNDS.products.map((p) => {
    const named = product(p.id);
    return `
<section class="snd-part" id="${p.id}" aria-labelledby="${p.id}-h">
  <h2 id="${p.id}-h"><img src="${LOGOS}${named.logo}${LOGO}" alt="" width="40" height="40">${T(named.name)}</h2>
  <ul class="snd-list" data-product="${p.id}">${p.sounds.map((s) => tile(p, s)).join('')}
  </ul>
</section>`;
  }).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T('sounds.title')}</title>
<meta name="description" content="${T('sounds.description')}">
<link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="${STYLES}">
<script type="application/json" id="snd-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="${SCRIPT}" defer></script>
</head>
<body>
${drawing('sounds-sprite')}
<header class="sh-wrap sh-top">
  <h1>${T('sounds.heading')}</h1>
  <dl class="snd-key">
    <div><dt>${T('sounds.bars')}</dt><dd>${T('sounds.barsAre', { span: MEASURE.span })}</dd></div>
    <div><dt>${T('sounds.db')}</dt><dd>${T('sounds.dbIs', { ceiling: MEASURE.ceiling })}</dd></div>
  </dl>
</header>
<nav class="sh-nav" aria-label="${T('sounds.products')}"><ul>${SOUNDS.products.map((p) => `<li><a href="#${p.id}">${T(product(p.id).short)}</a></li>`).join('')}<li><a href="${SYSTEM}">${T('sounds.system')}</a></li></ul></nav>
<main class="sh-wrap">${parts}
</main>
${aboutFoot()}
</body>
</html>
`;
}

export { soundsPage };
