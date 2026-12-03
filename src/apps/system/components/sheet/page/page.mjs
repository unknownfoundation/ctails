// The sheet of the design system whole (system/index.html): its head, the sprite (the marks and the family's animals
// whole), its own head with the four clouds, the jumps to its parts, the table of who has what, the base shared by all
// four in each dress, one set a product, and its foot.
import { T } from '../../../build/locales.mjs';
import { aboutFoot } from '../../base/about/about.mjs';
import { FAMILY, STYLES, SCRIPT } from '../../../build/paths.mjs';
import { PRODUCTS } from '../../../build/content.mjs';
import { QUIZ_VERDICT_GLYPHS } from '../../../../../family/components/choice/verdict-heading.mjs';
import { drawing, figures } from '../../../build/drawings.mjs';
import { section } from '../sections/sections.mjs';
import { whoHasWhat } from '../who-has-what/who-has-what.mjs';
import { productSet } from '../product-set/product-set.mjs';
import { buttonPart } from '../../base/button/button.mjs';
import { servicePart } from '../../base/service/service.mjs';
import { badgePart } from '../../base/chip/chip.mjs';
import { noticePart } from '../../base/notice/notice.mjs';
import { tilePart } from '../../base/letter-tile/letter-tile.mjs';
import { pressPart } from '../../base/press-sound/press-sound.mjs';
import { motionPart } from '../../base/interface-motion/interface-motion.mjs';

// where the sheet's head sends a reader: the family's note of the system and the tool that measures each site
const NOTE = `<code>${T('technical.note')}</code>`;
const AUDIT = `<code>${T('technical.audit')}</code>`;

function base() {
  const lead = `<p>${T('base.lead')}</p><p class="sh-family">${T('base.family')}</p>`;
  return section('base', T('base.heading'), lead, [buttonPart(), servicePart(), badgePart(), noticePart(), tilePart(), pressPart(), motionPart()].join('\n'));
}

function page() {
  const sets = PRODUCTS.map(productSet).join('\n');
  const intro = T('sheet.intro', { note: NOTE, audit: AUDIT, gap: `<span class="gap-mark">${T('sheet.gap')}</span>`, sample: `<code>${T('technical.sample')}</code>` });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T('sheet.title')}</title>
<meta name="description" content="${T('sheet.description')}">
<link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="${STYLES}">
<script src="${SCRIPT}" defer></script>
</head>
<body>
${drawing('sprite', { figures: [figures(sets), QUIZ_VERDICT_GLYPHS].join('\n') })}
<header class="sh-wrap sh-top">
${drawing('family-clouds', { label: T('sheet.clouds') })}
  <h1>${T('sheet.heading')}</h1>
  <p class="sh-lead">${T('sheet.lead')}</p>
  <p>${intro}</p>
</header>
<nav class="sh-nav" aria-label="${T('sheet.jumps')}"><ul><li><a href="#who">${T('who.heading')}</a></li><li><a href="#base">${T('sheet.shared')}</a></li>${PRODUCTS.map((p) => `<li><a href="#${p.id}">${T(p.short)}</a></li>`).join('')}</ul></nav>
<main class="sh-wrap">
${whoHasWhat()}
${base()}
${sets}
</main>
${aboutFoot({ serviceIcons: true })}
</body>
</html>
`;
}

export { page };
