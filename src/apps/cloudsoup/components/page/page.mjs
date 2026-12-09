// A page whole: its head (title, description, the icon, the stylesheets and scripts it loads), the skip link (the first
// stop), the family's bar, the phone's head, then the search, the side column and the main column (the one
// view of the page, Previous and Next, the foot) and the dialogs. A view is an area's page (its overview,
// its brief cards, or its empty shelf), or a card's page.
import { renderNoticeHost } from '../../../../shared/views/windows/notice.mjs';
import { E, field } from '../../../../cloudsoup/build/field-markup.mjs';
import { L, T, used } from '../../../../cloudsoup/build/locales.mjs';
import { groupOf, SITE } from '../../../../cloudsoup/build/read-reference.mjs';
import { FONTS, LOGO, PRESS_SOUND, SCRIPT, STYLESHEET, addressFrom, cardPage } from '../../../../cloudsoup/build/paths.mjs';
import { drawing } from '../../../../cloudsoup/build/drawings.mjs';
import { VIEW_CARD } from '../../consts/views.mjs';
import { bar } from '../../../../../scripts/build/bar.mjs';
import { searchBlock } from '../../../../cloudsoup/views/reference/search.mjs';
import { sidebar } from '../../../../cloudsoup/views/side-column.mjs';
import { areaMasthead, cardMasthead } from '../../../../cloudsoup/views/masthead.mjs';
import { foot } from '../../../../cloudsoup/views/foot.mjs';
import { aboutSheet } from '../../../../cloudsoup/views/about.mjs';

// Every outward link uses the same silhouette, painted in the link's own colour.
const leavingMark = encodeURIComponent(drawing('leave'));

// the one line that runs before the page is drawn: the styles for a page with its script
const EARLY = `document.documentElement.classList.add('js');`;

// Follow the direction with the destination's area or group when it changes.
function stepLabel(view, page, word) {
  const otherArea = view.area.id !== page.area.id;
  if (!otherArea && view.card.group === page.card.group) return L(word);
  const place = otherArea ? view.area.name : groupOf.get(view.card.group).name;
  return L('steps.context', { fill: { step: L(word), place: field(place) }, sources: { step: { label: word }, place: { field: place.ref } } });
}

// Previous and Next: two quiet links to the views before and after this one in the site's order, each naming it;
// the first view has no Previous and the last no Next
function stepsBar(page) {
  const { at, steps } = page;
  const link = (view, { id, word, before = '', after = '' }) => (view
    ? `<a class="btn btn-quiet step" id="${id}" href="${E(addressFrom(at, cardPage(view.area.id, view.card.id)))}"><span><span class="step-l">${before}${stepLabel(view, page, word)}${after}</span> <span class="step-n">${field(view.card.shortName)}</span></span></a>`
    : '');
  return `<nav class="soup-bar" id="bar" aria-label="${T('steps.navigation')}" hidden>
${link(steps.previous, { id: 'prev', word: 'steps.previous', before: drawing('arrow-back') })}
${link(steps.next, { id: 'next', word: 'steps.next', after: drawing('arrow-after') })}
</nav>`;
}

const phoneHead = () => `<header class="topbar" id="topbar" hidden>
<button class="pr areas-button" id="services" type="button" aria-label="${T('areas.heading')}" data-label-aria="areas.heading" aria-expanded="false" aria-controls="side"><span class="pr-face">${L('areas.heading')}</span></button>
<div class="top-mast"></div>
<button class="icon-btn pr" id="search-open" type="button" aria-label="${T('search.label')}" data-label-aria="search.label" aria-expanded="false" aria-controls="search"><span class="pr-face">${drawing('magnifier')}</span></button>
</header>`;

// page: { at (its path under the built root), kind, area, card, steps ({ previous, next }), title, description, main
// (the view), masthead }
function page(view, folder, buildStamp) {
  const { at } = view;
  const titleSources = { site: { field: SITE.name.ref } };
  const detail = view.card;
  if (view.area) titleSources[detail ? 'area' : 'page'] = { field: view.area.name.ref };
  if (detail) titleSources.card = { field: detail.name.ref };
  return `<!doctype html>
<html lang="en" data-product="cloudsoup"${detail ? ' class="on-card"' : ''}>
<head>
<meta charset="utf-8">
<style>:root { --leaving-mark: url("data:image/svg+xml,${leavingMark}"); }</style>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title data-label-fill="${E(JSON.stringify(titleSources))}">${view.title}</title>
${view.description ? `<meta name="description" content="${view.description}">\n` : ''}<link rel="icon" href="${E(addressFrom(at, LOGO))}">
<link rel="stylesheet" href="${E(addressFrom(at, FONTS))}">
<link rel="stylesheet" href="${E(addressFrom(at, STYLESHEET))}">
<script>${EARLY}</script>
<script src="${E(addressFrom(at, SCRIPT))}" defer></script>
<script src="${E(addressFrom(at, PRESS_SOUND))}" defer></script>
</head>
<body class="ft-page">
<a class="skip" href="#main" data-label="common.skip">${T('common.skip')}</a>
${bar(folder, { used })}
<div class="app">
${searchBlock(at, view.area)}
<div class="drawer" id="drawer">
${phoneHead()}
${sidebar(view, detail ? cardMasthead(at, view.area) : areaMasthead(at, view.area?.bowlNames ?? []))}
</div>
<div class="main"><main id="main" tabindex="-1">
${view.main}
</main>
${view.kind === VIEW_CARD ? stepsBar(view) : ''}
${foot(at, buildStamp)}
</div>
</div>
${aboutSheet()}
${renderNoticeHost(T)}
</body>
</html>
`;
}

export { page, phoneHead, stepsBar };
