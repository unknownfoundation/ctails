// Name the states and inputs passed to the family’s and the products’ existing renderers.
import { posix } from 'node:path';
import { escapeHtml as escape } from '../../build/escape.mjs';
import { bar } from '../../build/bar.mjs';
import { renderConfirmationSheet, renderReadingSheet } from '../../../src/family/components/sheet/sheet.mjs';
import { renderWebSearch } from '../../../src/family/components/source-links/web-search-link.mjs';
import { renderNamedSourceLink, renderSourceLinks, renderSourceMark } from '../../../src/family/components/source-links/source-links.mjs';
import { renderSearch } from '../../../src/apps/cloudsunset/components/search/search.mjs';
import { word } from '../../../src/apps/cloudsoup/build/locales.mjs';
import { L as balloonLabel } from '../../../src/apps/cloudballoon/build/locales.mjs';
import { foot as soupFoot } from '../../../src/apps/cloudsoup/components/foot/foot.mjs';
import { foot as balloonFoot } from '../../../src/apps/cloudballoon/components/foot/foot.mjs';
import { foot as forestFoot } from '../../../src/apps/cloudforest/components/shared/foot/foot.mjs';
import { renderFoot as sunsetFoot } from '../../../src/apps/cloudsunset/components/foot/foot.mjs';
import { areaMasthead, cardMasthead } from '../../../src/apps/cloudsoup/components/masthead/masthead.mjs';
import { mastheadLarge as balloonLarge, mastheadSmall as balloonSmall } from '../../../src/apps/cloudballoon/components/masthead/masthead.mjs';
import { mastheadLarge as forestLarge, mastheadSmall as forestSmall } from '../../../src/apps/cloudforest/components/shared/masthead/masthead.mjs';
import { renderMasthead as sunsetMasthead } from '../../../src/apps/cloudsunset/components/masthead/masthead.mjs';
import { button } from '../../../src/apps/system/components/base/button/button.mjs';
import { chip } from '../../../src/apps/system/components/base/chip/chip.mjs';
import { noticePart } from '../../../src/apps/system/components/base/notice/notice.mjs';
import { jumps } from '../../../src/apps/system/components/set/jumps/jumps.mjs';
import { player } from '../../../src/apps/system/components/set/player/player.mjs';
import { timers } from '../../../src/apps/system/components/set/timer/timer.mjs';
import { verdicts } from '../../../src/apps/system/components/set/verdict/verdict.mjs';
import { shapes } from '../../../src/apps/system/components/set/shapes/shapes.mjs';
import { rowOf } from '../../../src/apps/system/components/set/row/row.mjs';
import { choices } from '../../../src/apps/system/components/set/choice/choice.mjs';
import { SAMPLES } from '../../../src/apps/system/build/content.mjs';
import { byId, areaById } from '../../../src/apps/cloudsoup/build/content.mjs';
import { mainAddress, statementAddresses } from '../../../src/apps/cloudsoup/build/sources.mjs';

const ACTION_FLOOR = 44;
const COMPACT_LINK_FLOOR = 32;
const HEADING_MARK_FLOOR = 24;
const WINDOW_FRAME_HEIGHT = 360;
const interaction = ['rest', 'hover', 'pressed', 'focus'];
const buttons = [...interaction, 'disabled'];
const page = site => `${site}/index.html`;
const sources = { word, escape };
const label = key => escape(word(key));
const sample = byId.get('amazon-aurora');
const area = areaById.get('databases');
const address = mainAddress(statementAddresses(sample.definitions));
const evidence = { address, name: sample.name.text };
const webSearch = { subject: { type: 'section', kind: 'comps', service: sample.name.text, subHeading: word('panel.parts') } };
const target = (selector, token, floor, value) => ({ selector, token, floor, value });
const states = (names, draw) => Object.fromEntries(names.map(name => [name, product => draw(name, product)]));

const barSpecimen = (state, product) => ({
  markup: bar(posix.dirname(page(product))),
  base: page(product), rootClass: 'js has-sound',
  stateSelector: '.fam-sound',
  control: target('.fam-sound', '--target', ACTION_FLOOR),
  checked: state === 'off' ? false : null,
  width: 'both',
  full: true,
});

const buttonSpecimen = kind => states(buttons, state => ({
  markup: button(kind, label(kind === 'btn-quiet' ? 'common.close' : 'search.clear'), state === 'disabled'),
  stateSelector: 'button',
  control: target('button', '--target', ACTION_FLOOR),
}));

const sourceSpecimen = (markup, selector, token, floor) => ({
  markup, stateSelector: selector, control: target(selector, token, floor),
});

const leave = {
  question: balloonLabel('leave.title'), consequence: balloonLabel('leave.consequence'),
  safe: { label: balloonLabel('leave.stay'), action: 'stay' },
  commit: { label: balloonLabel('leave.go'), action: 'leave' },
};

function windowSpecimen(draw, height = WINDOW_FRAME_HEIGHT) {
  return { markup: draw(), modal: '.family-sheet', width: 'both', height };
}

const mastheads = {
  cloudsoup: { large: () => areaMasthead(page('cloudsoup'), area.bowlNames), small: () => cardMasthead(page('cloudsoup'), area) },
  cloudballoon: { large: balloonLarge, small: balloonSmall },
  cloudforest: { large: forestLarge, small: forestSmall },
  cloudsunset: { large: sunsetMasthead },
};

const feet = { cloudsoup: () => soupFoot(page('cloudsoup')), cloudballoon: balloonFoot, cloudforest: () => forestFoot(false), cloudsunset: sunsetFoot };
const masthead = (product, size) => ({ markup: mastheads[product][size](), base: page(product), width: 'both' });

const familySpecimens = {
  'scripts/build/bar.mjs': states([...interaction, 'off'], barSpecimen),
  'src/apps/system/components/base/button/button.mjs': {
    ...buttonSpecimen(''), ...Object.fromEntries(Object.entries(buttonSpecimen('btn-quiet')).map(([state, draw]) => [`quiet-${state}`, draw])),
    ...Object.fromEntries(Object.entries(buttonSpecimen('btn-wide')).map(([state, draw]) => [`wide-${state}`, draw])),
  },
  'src/family/components/source-links/source-links.mjs': {
    ...states(interaction, () => sourceSpecimen(renderNamedSourceLink({ ...sources, source: { ...evidence, label: 'source.awsPage' } }), '.source-link', '--s-6', COMPACT_LINK_FLOOR)),
    ...Object.fromEntries(Object.entries(states(interaction, () => sourceSpecimen(renderWebSearch({ ...sources, ...webSearch }), '.source-link', '--s-6', COMPACT_LINK_FLOOR))).map(([state, draw]) => [`web-search-${state}`, draw])),
    ...Object.fromEntries(Object.entries(states(interaction, () => sourceSpecimen(renderSourceMark({ ...sources, source: evidence }), '.section-source', '--s-5', HEADING_MARK_FLOOR))).map(([state, draw]) => [`mark-${state}`, draw])),
    compact: () => ({
      markup: renderSourceLinks({ ...sources, cards: [{ address: '../../cloudsoup/databases/amazon-aurora/index.html', name: sample.name.text }],
        awsPage: evidence, webSearch: webSearch, compact: true }),
      width: 'both',
    }),
  },
  'src/family/components/sheet/sheet.mjs': {
    'reading-open': () => windowSpecimen(() => renderReadingSheet({
      id: 'reading', heading: label('about.project'), close: label('common.close'),
      body: `<p>${label('about.parts.unofficial.text')}</p>`,
    })),
    'confirmation-open': () => windowSpecimen(() => renderConfirmationSheet({ id: 'confirmation', ...leave })),
    'urgent-open': () => windowSpecimen(() => renderConfirmationSheet({ id: 'urgent', ...leave, urgent: true })),
  },
  'src/apps/cloudsunset/components/search/search.mjs': states([...interaction, 'filled', 'empty'], state => ({
    markup: renderSearch(), base: page('cloudsunset'), width: 'both', rootClass: 'js',
    reveal: state === 'empty' ? '.find-empty' : null, value: ['filled', 'empty'].includes(state) ? sample.shortName.text : null,
    stateSelector: '#q', control: target('#q', '--target', ACTION_FLOOR),
  })),
  'src/apps/system/components/base/chip/chip.mjs': states([...buttons, 'selected'], state => ({
    markup: chip(SAMPLES.chips[0], '', state === 'selected' ? ' aria-pressed="true"' : state === 'disabled' ? ' aria-disabled="true"' : ''),
    style: 'system', stateSelector: '.chip', control: target('.chip', '--target', ACTION_FLOOR),
  })),
  'src/apps/system/components/set/choice/choice.mjs': {
    judged: () => ({ markup: choices(null, { seats: true }), style: 'system', width: 'both' }),
  },
  'src/apps/system/components/set/jumps/jumps.mjs': {
    selected: () => ({ markup: jumps({ id: 'cloudforest' }), style: 'system', width: 'both' }),
  },
  'src/apps/system/components/set/shapes/shapes.mjs': {
    kinds: () => ({ markup: shapes(), style: 'system', width: 'both' }),
  },
  'src/apps/system/components/set/row/row.mjs': states(['rest', 'hover', 'focus', 'open'], state => ({
    markup: `<ul class="rows">${rowOf(false)('ebs', { open: state === 'open' })}</ul>`, style: 'system', base: page('system'),
    stateSelector: state === 'hover' ? '.row' : '.row-head', width: 'both',
  })),
  'src/apps/system/components/base/notice/notice.mjs': {
    shown: () => ({ markup: noticePart(), style: 'system', width: 'both' }),
  },
  'src/apps/system/components/set/player/player.mjs': {
    seats: () => ({ markup: player({ id: 'cloudforest' }, { seats: true }), style: 'system', base: page('system'), width: 'both' }),
  },
  'src/apps/system/components/set/timer/timer.mjs': {
    running: () => ({ markup: timers({ id: 'cloudforest' }, { seats: true }), style: 'system', base: page('system'), width: 'both' }),
  },
  'src/apps/system/components/set/verdict/verdict.mjs': {
    answered: product => ({ markup: verdicts({ id: product }, { seats: product === 'cloudforest' }), style: 'system', base: page('system'), width: 'both' }),
  },
  'src/apps/cloudsoup/components/masthead/masthead.mjs': { large: product => masthead(product, 'large'), small: product => masthead(product, 'small') },
  'src/apps/cloudballoon/components/masthead/masthead.mjs': { large: product => masthead(product, 'large'), small: product => masthead(product, 'small') },
  'src/apps/cloudforest/components/shared/masthead/masthead.mjs': { large: product => masthead(product, 'large'), small: product => masthead(product, 'small') },
  'src/apps/cloudsunset/components/masthead/masthead.mjs': { large: product => masthead(product, 'large') },
  'src/apps/cloudsoup/components/foot/foot.mjs': { resting: product => ({ markup: feet[product](), reveal: '.ft-about', base: page(product), rootClass: 'js has-sound', width: 'both', full: true }) },
  'src/apps/cloudballoon/components/foot/foot.mjs': { resting: product => ({ markup: feet[product](), base: page(product), rootClass: 'js has-sound', width: 'both', full: true }) },
  'src/apps/cloudforest/components/shared/foot/foot.mjs': { resting: product => ({ markup: feet[product](), base: page(product), rootClass: 'js has-sound', width: 'both', full: true }) },
  'src/apps/cloudsunset/components/foot/foot.mjs': { resting: product => ({ markup: feet[product](), base: page(product), rootClass: 'js has-sound', width: 'both', full: true }) },
};

export { ACTION_FLOOR, COMPACT_LINK_FLOOR, buttons, familySpecimens, interaction, states, target };
