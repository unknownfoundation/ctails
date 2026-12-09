// Use real Soup records and renders to exhibit the product’s own controls and layouts.
import { posix } from 'node:path';
import { cardById, areaById } from '../../../src/cloudsoup/build/read-reference.mjs';
import { buildCardPagePath } from '../../../src/cloudsoup/build/paths.mjs';
import { readRawWord } from '../../../src/cloudsoup/build/locales.mjs';
import { drawing } from '../../../src/cloudsoup/build/drawings.mjs';
import { VIEW_CARD } from '../../../src/apps/cloudsoup/consts/views.mjs';
import { renderPage, renderPhoneHead, renderStepsBar } from '../../../src/apps/cloudsoup/components/page/page.mjs';
import { renderServiceCard } from '../../../src/cloudsoup/views/reference/service-card.mjs';
import { renderOverview } from '../../../src/cloudsoup/views/reference/overview.mjs';
import { renderBriefArea } from '../../../src/cloudsoup/views/reference/brief-and-empty-areas.mjs';
import { renderSearchBlock } from '../../../src/cloudsoup/views/reference/search.mjs';
import { renderSideColumn } from '../../../src/cloudsoup/views/side-column.mjs';
import { renderCardMasthead } from '../../../src/cloudsoup/views/masthead.mjs';
import { renderWebSearch } from '../../../src/shared/views/sources/web-search-link.mjs';
import { escapeHtml as escape } from '../../build/escape.mjs';
import { ACTION_FLOOR, buttons, interaction, states, target } from './family-specimens.mjs';

const SEARCH_FIELD_FLOOR = 44;
const CARD_FRAME_HEIGHT = 740;
const MENU_FRAME_HEIGHT = 680;
const DRAWER_FRAME_HEIGHT = 600;
const SEARCH_FRAME_HEIGHT = 148;
const area = areaById.get('databases');
const card = cardById.get('amazon-aurora');
const at = buildCardPagePath(area.id, card.id);
const view = { at, area, card, kind: VIEW_CARD };
const nextCard = { area, card: cardById.get('amazon-rds'), kind: VIEW_CARD };
const scope = markup => `<main id="main">${markup}</main>`;
const familyMark = { word: readRawWord, escape };
const leavingInk = `:root { --leaving-mark: url("data:image/svg+xml,${encodeURIComponent(drawing('leave'))}"); }`;
const soupFrame = { base: at, css: leavingInk };
const areaControl = target('.areas-button', '--target', ACTION_FLOOR);
const searchControl = target('.find input', '--target', SEARCH_FIELD_FLOOR);
const context = {
  markup: renderPage({ ...view, steps: { next: nextCard }, title: escape(card.name.text), main: renderServiceCard(card, area, at) }, posix.dirname(at)).split('<body class="ft-page">')[1].split('</body>')[0],
  ...soupFrame, bodyClass: 'ft-page', rootClass: 'js on-card', full: true,
};

const soupSpecimens = {
  'src/apps/cloudsoup/components/page/page.mjs': {
    ...states([...buttons, 'open'], state => ({
      ...soupFrame, markup: `<div class="drawer">${renderPhoneHead()}</div>`, rootClass: 'js',
      reveal: '.topbar', width: 'phone', stateSelector: '.areas-button', expanded: state === 'open', control: areaControl,
    })),
    ...Object.fromEntries(Object.entries(states([...buttons, 'open'], state => ({
      ...soupFrame, markup: `<div class="drawer">${renderPhoneHead()}</div>`, rootClass: 'js',
      reveal: '.topbar', width: 'phone', stateSelector: '#search-open', expanded: state === 'open',
      control: target('#search-open', '--target', ACTION_FLOOR),
    }))).map(([state, draw]) => [`search-button-${state}`, draw])),
    steps: () => ({
      ...soupFrame, markup: renderStepsBar({ ...view, steps: { previous: nextCard, next: nextCard } }),
      reveal: '.soup-bar', width: 'both', rootClass: 'js', control: target('.step', '--target', ACTION_FLOOR),
    }),
    'drawer-open': () => ({
      ...context, rootClass: context.rootClass + ' drawer-open', reveal: '.topbar', stateSelector: '#services', expanded: true,
      width: 'phone', height: DRAWER_FRAME_HEIGHT,
    }),
  },
  'src/apps/cloudsoup/components/search/search.mjs': states([...interaction, 'open', 'filled', 'empty', 'clear-rest', 'clear-hover', 'clear-pressed', 'clear-focus', 'close-rest', 'close-hover', 'close-pressed', 'close-focus'], state => ({
    ...soupFrame, markup: renderSearchBlock(at, area), reveal: ['.soup-search', ...(state.startsWith('clear-') ? ['#find-clear'] : []), ...(state === 'empty' ? ['#empty'] : [])].join(', '),
    open: state === 'open' ? '.soup-search' : null, width: state === 'open' || state.startsWith('close-') ? 'phone' : 'both',
    rootClass: 'js', addOpen: '.soup-search', height: SEARCH_FRAME_HEIGHT,
    value: ['filled', 'empty'].includes(state) || state.startsWith('clear-') ? card.shortName.text : null,
    stateSelector: state.startsWith('clear-') ? '#find-clear' : state.startsWith('close-') ? '#search-close' : '.find .field, #find',
    control: state.startsWith('clear-') || state.startsWith('close-') ? target(state.startsWith('clear-') ? '#find-clear' : '#search-close', '--target', ACTION_FLOOR) : searchControl,
  })),
  'src/apps/cloudsoup/components/service-card/service-card.mjs': {
    card: () => ({ ...soupFrame, markup: scope(renderServiceCard(card, area, at)), width: 'both', height: CARD_FRAME_HEIGHT, rootClass: 'on-card', full: true }),
  },
  'src/family/components/source-links/source-links.mjs': {
    ...states(interaction, () => ({
      ...soupFrame, markup: scope(renderWebSearch({ ...familyMark, mark: true,
        subject: { type: 'section', kind: 'comps', service: card.name.text, subHeading: readRawWord('panel.parts') } })), stateSelector: '.web-search-mark',
      control: target('.web-search-mark', '--target', ACTION_FLOOR),
    })),
  },
  'src/apps/cloudsoup/components/overview/overview.mjs': {
    area: () => ({ ...soupFrame, markup: scope(renderOverview(area, at)), width: 'both', height: CARD_FRAME_HEIGHT, full: true }),
  },
  'src/apps/cloudsoup/components/side-column/side-column.mjs': {
    current: () => ({
      ...soupFrame, markup: renderSideColumn(view, renderCardMasthead(at, area)), width: 'desktop', height: MENU_FRAME_HEIGHT,
      control: target('.side-row .go', '--row-h', ACTION_FLOOR),
    }),
  },
  'src/apps/cloudsoup/components/other-areas/other-areas.mjs': states([...buttons, 'open'], state => ({
    ...soupFrame, markup: scope(renderBriefArea({ ...area, services: [card] }, at)),
    stateSelector: '.row-btn', reveal: '.row-btn', open: state === 'open' ? '.row' : null,
    expanded: state === 'open', width: 'both', rootClass: 'js',
    control: target('.row-btn', '--target', ACTION_FLOOR),
  })),
};

export { soupSpecimens };
