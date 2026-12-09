// The sheet of sounds whole (system/sounds.html): every sound of the four products, product by product in the bar's
// order, each played by name from its product's own script. The page holds no product's sound and no length of its
// own: it carries, for its script, each product's script with the --snd-* lengths of its stylesheet, how to measure,
// and the words the script writes.
import { renderWord } from '../../../build/locales.mjs';
import { renderAboutFoot } from '../../base/about/about.mjs';
import { FAMILY, LOGOS, STYLES, SCRIPT } from '../../../build/paths.mjs';
import { SOUNDS } from '../../../build/content.mjs';
import { findProduct } from '../../../build/sample-selection.mjs';
import { renderDrawing } from '../../../build/drawings.mjs';
import { listProductSoundScripts, prepareSoundMeasurementPayload } from '../../../build/sounds.mjs';
import { renderSoundTile } from '../tile/tile.mjs';

const SYSTEM = 'index.html';
const LOGO = '.svg';

function renderSoundsSection(resources = listProductSoundScripts()) {
  const data = prepareSoundMeasurementPayload(resources);
  const parts = SOUNDS.products.map((p) => {
    const named = findProduct(p.id);
    return `
<section class="snd-part" id="${p.id}" aria-labelledby="${p.id}-h">
  <h2 id="${p.id}-h"><img src="${LOGOS}${named.logo}${LOGO}" alt="" width="40" height="40">${renderWord(named.name)}</h2>
  <ul class="snd-list" data-product="${p.id}">${p.sounds.map((s) => renderSoundTile(p, s)).join('')}
  </ul>
</section>`;
  }).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord('sounds.title')}</title>
<meta name="description" content="${renderWord('sounds.description')}">
<link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="${STYLES}">
<script type="application/json" id="snd-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="${SCRIPT}" defer></script>
</head>
<body>
${renderDrawing('sounds-sprite')}
<header class="sh-wrap sh-top">
  <h1>${renderWord('sounds.heading')}</h1>
  <dl class="snd-key">
    <div><dt>${renderWord('sounds.bars')}</dt><dd>${renderWord('sounds.barsAre', { span: data.measure.span })}</dd></div>
    <div><dt>${renderWord('sounds.db')}</dt><dd>${renderWord('sounds.dbIs', { ceiling: data.measure.ceiling })}</dd></div>
  </dl>
</header>
<nav class="sh-nav" aria-label="${renderWord('sounds.products')}"><ul>${SOUNDS.products.map((p) => `<li><a href="#${p.id}">${renderWord(findProduct(p.id).short)}</a></li>`).join('')}<li><a href="${SYSTEM}">${renderWord('sounds.system')}</a></li></ul></nav>
<main class="sh-wrap">${parts}
</main>
${renderAboutFoot()}
</body>
</html>
`;
}

export { renderSoundsSection };
