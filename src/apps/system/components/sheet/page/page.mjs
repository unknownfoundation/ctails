// The sheet of the design system whole (system/index.html): its head, the sprite (the marks and the family's animals
// whole), its own head with the four clouds, the jumps to its parts, the table of who has what, the base shared by all
// four in each dress, one set a product, and its foot.
import { renderWord } from '../../../build/locales.mjs';
import { renderAboutFoot } from '../../base/about/about.mjs';
import { FAMILY, STYLES, SCRIPT } from '../../../build/paths.mjs';
import { PRODUCTS } from '../../../build/content.mjs';
import { QUIZ_VERDICT_GLYPHS } from '../../../../../shared/views/controls/verdict-heading.mjs';
import { renderDrawing, readAnimalFigureGroups } from '../../../build/drawings.mjs';
import { renderSection } from '../sections/sections.mjs';
import { renderWhoHasWhat } from '../who-has-what/who-has-what.mjs';
import { renderProductSet } from '../product-set/product-set.mjs';
import { buttonPart } from '../../base/button/button.mjs';
import { renderServiceSection } from '../../base/service/service.mjs';
import { renderBadgeSection } from '../../base/badge/badge.mjs';
import { renderNoticeSection } from '../../base/notice/notice.mjs';
import { tilePart } from '../../base/letter-tile/letter-tile.mjs';
import { renderPressSoundSection } from '../../base/press-sound/press-sound.mjs';
import { renderInterfaceMotionSection } from '../../base/interface-motion/interface-motion.mjs';

// where the sheet's head sends a reader: the family's note of the system and the tool that measures each site
const NOTE = `<code>${renderWord('technical.note')}</code>`;
const AUDIT = `<code>${renderWord('technical.audit')}</code>`;

function base() {
  const lead = `<p>${renderWord('base.lead')}</p><p class="sh-family">${renderWord('base.family')}</p>`;
  return renderSection('base', renderWord('base.heading'), lead, [buttonPart(), renderServiceSection(), renderBadgeSection(), renderNoticeSection(), tilePart(), renderPressSoundSection(), renderInterfaceMotionSection()].join('\n'));
}

function page() {
  const sets = PRODUCTS.map(renderProductSet).join('\n');
  const intro = renderWord('sheet.intro', { note: NOTE, audit: AUDIT, gap: `<span class="gap-mark">${renderWord('sheet.gap')}</span>`, sample: `<code>${renderWord('technical.sample')}</code>` });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord('sheet.title')}</title>
<meta name="description" content="${renderWord('sheet.description')}">
<link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="${STYLES}">
<script src="${SCRIPT}" defer></script>
</head>
<body>
${renderDrawing('sprite', { figures: [readAnimalFigureGroups(sets), QUIZ_VERDICT_GLYPHS].join('\n') })}
<header class="sh-wrap sh-top">
${renderDrawing('family-clouds', { label: renderWord('sheet.clouds') })}
  <h1>${renderWord('sheet.heading')}</h1>
  <p class="sh-lead">${renderWord('sheet.lead')}</p>
  <p>${intro}</p>
</header>
<nav class="sh-nav" aria-label="${renderWord('sheet.jumps')}"><ul><li><a href="#who">${renderWord('who.heading')}</a></li><li><a href="#base">${renderWord('sheet.shared')}</a></li>${PRODUCTS.map((p) => `<li><a href="#${p.id}">${renderWord(p.short)}</a></li>`).join('')}</ul></nav>
<main class="sh-wrap">
${renderWhoHasWhat(NOTE)}
${base()}
${sets}
</main>
${renderAboutFoot({ serviceIcons: true })}
</body>
</html>
`;
}

export { page };
