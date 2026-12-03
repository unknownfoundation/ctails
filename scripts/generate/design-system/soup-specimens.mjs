// Use real Soup records and renders to exhibit the product’s own controls and layouts.
import { posix } from 'node:path';
import { byId, areaById } from '../../../src/apps/cloudsoup/build/content.mjs';
import { cardPage, TERMS_PAGE } from '../../../src/apps/cloudsoup/build/paths.mjs';
import { word } from '../../../src/apps/cloudsoup/build/locales.mjs';
import { drawing } from '../../../src/apps/cloudsoup/build/drawings.mjs';
import { VIEW_CARD } from '../../../src/apps/cloudsoup/consts/views.mjs';
import { page, phoneHead, stepsBar } from '../../../src/apps/cloudsoup/components/page/page.mjs';
import { service } from '../../../src/apps/cloudsoup/components/service-card/service-card.mjs';
import { overview } from '../../../src/apps/cloudsoup/components/overview/overview.mjs';
import { termsView } from '../../../src/apps/cloudsoup/components/other-areas/other-areas.mjs';
import { searchBlock } from '../../../src/apps/cloudsoup/components/search/search.mjs';
import { sidebar } from '../../../src/apps/cloudsoup/components/side-column/side-column.mjs';
import { cardMasthead } from '../../../src/apps/cloudsoup/components/masthead/masthead.mjs';
import { renderAskAi } from '../../../src/family/components/source-links/source-links.mjs';
import { escapeHtml as escape } from '../../build/escape.mjs';
import { ACTION_FLOOR, buttons, interaction, states, target } from './family-specimens.mjs';

const SEARCH_FIELD_FLOOR = 44;
const CARD_FRAME_HEIGHT = 740;
const MENU_FRAME_HEIGHT = 680;
const DRAWER_FRAME_HEIGHT = 600;
const SEARCH_FRAME_HEIGHT = 148;
const area = areaById.get('databases');
const card = byId.get('amazon-aurora');
const at = cardPage(area.id, card.id);
const view = { at, area, card, kind: VIEW_CARD };
const nextCard = { area, card: byId.get('amazon-rds'), kind: VIEW_CARD };
const scope = markup => `<main id="main">${markup}</main>`;
const familyMark = { word, escape };
const leavingInk = `:root { --leaving-mark: url("data:image/svg+xml,${encodeURIComponent(drawing('leave'))}"); }`;
const soupFrame = { base: at, css: leavingInk };
const areaControl = target('.areas-button', '--target', ACTION_FLOOR);
const searchControl = target('.find input', '--target', SEARCH_FIELD_FLOOR);
const context = {
  markup: page({ ...view, steps: { next: nextCard }, title: escape(card.name.text), main: service(card, area, at) }, posix.dirname(at)).split('<body class="ft-page">')[1].split('</body>')[0],
  ...soupFrame, bodyClass: 'ft-page', rootClass: 'js on-card', full: true,
};

const soupSpecimens = {
  'src/apps/cloudsoup/components/page/page.mjs': {
    ...states([...buttons, 'open'], state => ({
      ...soupFrame, markup: `<div class="drawer">${phoneHead()}</div>`, rootClass: 'js',
      reveal: '.topbar', width: 'phone', stateSelector: '.areas-button', expanded: state === 'open', control: areaControl,
    })),
    ...Object.fromEntries(Object.entries(states([...buttons, 'open'], state => ({
      ...soupFrame, markup: `<div class="drawer">${phoneHead()}</div>`, rootClass: 'js',
      reveal: '.topbar', width: 'phone', stateSelector: '#search-open', expanded: state === 'open',
      control: target('#search-open', '--target', ACTION_FLOOR),
    }))).map(([state, draw]) => [`search-button-${state}`, draw])),
    steps: () => ({
      ...soupFrame, markup: stepsBar({ ...view, steps: { previous: nextCard, next: nextCard } }),
      reveal: '.soup-bar', width: 'both', rootClass: 'js', control: target('.step', '--target', ACTION_FLOOR),
    }),
    'drawer-open': () => ({
      ...context, rootClass: context.rootClass + ' drawer-open', reveal: '.topbar', stateSelector: '#services', expanded: true,
      width: 'phone', height: DRAWER_FRAME_HEIGHT,
    }),
  },
  'src/apps/cloudsoup/components/search/search.mjs': states([...interaction, 'open', 'filled', 'empty', 'clear-rest', 'clear-hover', 'clear-pressed', 'clear-focus', 'close-rest', 'close-hover', 'close-pressed', 'close-focus'], state => ({
    ...soupFrame, markup: searchBlock(at, area), reveal: ['.soup-search', ...(state.startsWith('clear-') ? ['#find-clear'] : []), ...(state === 'empty' ? ['#empty'] : [])].join(', '),
    open: state === 'open' ? '.soup-search' : null, width: state === 'open' || state.startsWith('close-') ? 'phone' : 'both',
    rootClass: 'js', addOpen: '.soup-search', height: SEARCH_FRAME_HEIGHT,
    value: ['filled', 'empty'].includes(state) || state.startsWith('clear-') ? card.shortName.text : null,
    stateSelector: state.startsWith('clear-') ? '#find-clear' : state.startsWith('close-') ? '#search-close' : '.find .field, #find',
    control: state.startsWith('clear-') || state.startsWith('close-') ? target(state.startsWith('clear-') ? '#find-clear' : '#search-close', '--target', ACTION_FLOOR) : searchControl,
  })),
  'src/apps/cloudsoup/components/service-card/service-card.mjs': {
    card: () => ({ ...soupFrame, markup: scope(service(card, area, at)), width: 'both', height: CARD_FRAME_HEIGHT, rootClass: 'on-card', full: true }),
  },
  'src/family/components/source-links/source-links.mjs': {
    ...states(interaction, () => ({
      ...soupFrame, markup: scope(renderAskAi({ ...familyMark, mark: true, place: 'parts',
        subject: { service: card.name.text, subHeading: word('panel.parts') } })), stateSelector: '.ask-ai-mark',
      control: target('.ask-ai-mark', '--target', ACTION_FLOOR),
    })),
  },
  'src/apps/cloudsoup/components/overview/overview.mjs': {
    area: () => ({ ...soupFrame, markup: scope(overview(area, at)), width: 'both', height: CARD_FRAME_HEIGHT, full: true }),
  },
  'src/apps/cloudsoup/components/side-column/side-column.mjs': {
    current: () => ({
      ...soupFrame, markup: sidebar(view, cardMasthead(at, area)), width: 'desktop', height: MENU_FRAME_HEIGHT,
      control: target('.side-row .go', '--row-h', ACTION_FLOOR),
    }),
  },
  'src/apps/cloudsoup/components/other-areas/other-areas.mjs': states([...buttons, 'open'], state => ({
    ...soupFrame, markup: scope(termsView([{ ...area, terms: area.terms.slice(0, 1) }])),
    stateSelector: '.row-btn', reveal: '.row-btn', open: state === 'open' ? '.row' : null,
    expanded: state === 'open', width: 'both', rootClass: 'js', base: TERMS_PAGE,
    control: target('.row-btn', '--target', ACTION_FLOOR),
  })),
};

export { soupSpecimens };
