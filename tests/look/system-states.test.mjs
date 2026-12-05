// The same fragment names a different specimen on the design and sounds sheets.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { parse, walk, textOf } from '../../scripts/check/html.mjs';
import { addressPage } from '../addresses/page.mjs';
import { readSystemState, registeredAddresses } from '../addresses/registered.mjs';
import { browser, viewsOf } from '../lib/browser.mjs';
import { knownAs, roots } from '../lib/roots.mjs';

const NOTICE_PALETTES = 4;
const NOTICE_SPECIMENS_PER_KIND = 3;
const DESIGN = 'system/index.html';
const SOUNDS = 'system/sounds.html';
const PORT = Number(process.env.LOOK_BROWSER_PORT ?? 9728);
const VIEWS = viewsOf('360,1440');
const EXPECTED_STATES = 47;
const MUTE = '?sound=off';
const PRESS_SAMPLE = '#cloudsoup .snd-play';
const BALLOON_SAMPLES = 8;
const FOREST_SAMPLES = 26;
const PRODUCTS = Object.freeze({
  cloudsoup: ['Cloud Soup', 1],
  cloudballoon: ['Cloud Balloon', BALLOON_SAMPLES],
  cloudforest: ['Cloud Forest', FOREST_SAMPLES],
  cloudsunset: ['Cloud Sunset', 1],
});
const DESIGN_HEADINGS = Object.freeze({
  who: 'Who has what',
  base: 'Shared by all four',
  'b-button': 'Button families',
  'b-aws': 'A service, a link to AWS’s page, AWS’s quoted line',
  'b-chip': 'State badges',
  'b-notice': 'Notices',
  'b-letter-tile': 'A service without an AWS icon: the grey letter tile',
  'b-sound': 'The two press sounds',
  'b-motion': 'The interface’s motions',
  'cloudsoup-p-shapes': 'The four shapes of the kinds',
  'cloudsoup-p-row': 'A row that opens to its card',
  'cloudsoup-p-search': 'A search field',
  'cloudsoup-p-world': 'This world’s own motions',
  'cloudballoon-p-shapes': 'The four shapes of the kinds',
  'cloudballoon-p-counter': 'A counter',
  'cloudballoon-p-choice': 'A choice of an answer',
  'cloudballoon-p-verdict': 'A verdict and the way back',
  'cloudballoon-p-cardlink': 'A link to a card in Cloud Soup',
  'cloudballoon-p-player': 'A player',
  'cloudballoon-p-timer': 'The question timer',
  'cloudballoon-p-world': 'This world’s own motions',
  'cloudforest-p-shapes': 'The four shapes of the kinds',
  'cloudforest-p-choice': 'A choice of an answer',
  'cloudforest-p-timer': 'The timer and countdown',
  'cloudforest-p-verdict': 'A verdict and the way back',
  'cloudforest-p-cardlink': 'A link to a card in Cloud Soup',
  'cloudforest-p-player': 'A player',
  'cloudforest-p-marks': 'The seat’s marks',
  'cloudforest-p-end': 'The end of a game',
  'cloudforest-p-world': 'This world’s own motions',
  'cloudsunset-p-tabs': 'A row of jumps',
  'cloudsunset-p-row': 'A row that opens to its card',
  'cloudsunset-p-search': 'A search field',
  'cloudsunset-p-cardlink': 'A link to a card in Cloud Soup',
  'cloudsunset-p-world': 'This world’s own motions',
  about: 'About this page',
});

const PRODUCT_STYLES = 4;
const BUTTON_KINDS = 14;
const ROW_STATES = 4;
const TWO_STAGES = 2;
const SERVICE_ICONS = 8;
const AWS_LINK_EXAMPLES = 10;
const QUOTED_EXAMPLES = 2;
const LETTER_TILE_STYLES = 3;
const SOUND_LEVELS = 3;
const INTERFACE_MOTIONS = 3;
const STAGES_PER_MOTION = 2;
const BALLOON_CHOICE_EXAMPLES = 9;
const QUESTION_CARD_STATES = 3;
const VERDICT_MARKS = 3;
const CARD_LINK_STATES = 3;
const BALLOON_TIMER_STATES = 3;
const FOREST_CHOICE_GROUPS = 5;
const FOREST_TIMER_STATES = 6;
const ARTWORK_CREDITS = 5;
const DESIGN_SPECIMENS = Object.freeze({
  who: [['table.has-table']],
  base: [['#b-button .button-family', PRODUCT_STYLES]],
  'b-button': [['.button-family', PRODUCT_STYLES], ['[data-button-kind]', BUTTON_KINDS]],
  'b-aws': [['.dress', PRODUCT_STYLES], ['.svc', SERVICE_ICONS], ['.a-aws', AWS_LINK_EXAMPLES], ['blockquote.quote', QUOTED_EXAMPLES]],
  'b-chip': [['.badge', 2]],
  'b-notice': [['.dress:has(.notice-specimen)', NOTICE_PALETTES], ['.notice-specimen[data-kind=error]', NOTICE_SPECIMENS_PER_KIND], ['.notice-specimen[data-kind=info]', NOTICE_SPECIMENS_PER_KIND]],
  'b-letter-tile': [['.dress:has(.sh-letter-tile)', LETTER_TILE_STYLES]],
  'b-sound': [['.sh-link[href$="sounds.html"]'], ['code', SOUND_LEVELS]],
  'b-motion': [['.stage-pair', INTERFACE_MOTIONS], ['.stage', INTERFACE_MOTIONS * STAGES_PER_MOTION]],
  cloudsoup: [['.objs'], ['#cloudsoup-p-shapes .signs', TWO_STAGES]],
  cloudballoon: [['.objs'], ['#cloudballoon-p-shapes .signs', TWO_STAGES]],
  cloudforest: [['.objs'], ['#cloudforest-p-shapes .signs', TWO_STAGES]],
  cloudsunset: [['.objs'], ['#cloudsunset-p-tabs .jumps', ROW_STATES]],
  'cloudsoup-p-shapes': [['.signs', TWO_STAGES]],
  'cloudsoup-p-row': [['.row', ROW_STATES], ['.row.is-open']],
  'cloudsoup-p-search': [['.search', ROW_STATES], ['.found'], ['.empty']],
  'cloudsoup-p-world': [['.stage', TWO_STAGES], ['.plate-a', TWO_STAGES]],
  'cloudballoon-p-shapes': [['.signs', TWO_STAGES]],
  'cloudballoon-p-counter': [['.counter']],
  'cloudballoon-p-choice': [['.st:has(.choice)', BALLOON_CHOICE_EXAMPLES], ['.stem', QUESTION_CARD_STATES]],
  'cloudballoon-p-verdict': [['.choices', TWO_STAGES], ['.choice-mark', VERDICT_MARKS]],
  'cloudballoon-p-cardlink': [['.a-card', CARD_LINK_STATES]],
  'cloudballoon-p-player': [['.player']],
  'cloudballoon-p-timer': [['.timer', BALLOON_TIMER_STATES]],
  'cloudballoon-p-world': [['.stage-pair', TWO_STAGES]],
  'cloudforest-p-shapes': [['.signs', TWO_STAGES]],
  'cloudforest-p-choice': [['.choices', FOREST_CHOICE_GROUPS], ['.stem', QUESTION_CARD_STATES]],
  'cloudforest-p-timer': [['.timer', FOREST_TIMER_STATES]],
  'cloudforest-p-verdict': [['.stamp', TWO_STAGES], ['.quote']],
  'cloudforest-p-cardlink': [['.a-card', CARD_LINK_STATES]],
  'cloudforest-p-player': [['.player:has(.player-name)']],
  'cloudforest-p-marks': [['.fm-port', TWO_STAGES], ['.fm-plate', TWO_STAGES], ['.fm-seal']],
  'cloudforest-p-end': [['.fe-podium .w-fig', PRODUCT_STYLES], ['.fe-rules']],
  'cloudforest-p-world': [['.stage-pair', PRODUCT_STYLES]],
  'cloudsunset-p-tabs': [['.jumps', ROW_STATES]],
  'cloudsunset-p-row': [['.row', ROW_STATES], ['.row.is-open']],
  'cloudsunset-p-search': [['.search', ROW_STATES], ['.found'], ['.empty']],
  'cloudsunset-p-cardlink': [['.a-card', CARD_LINK_STATES]],
  'cloudsunset-p-world': [['.stage-pair', TWO_STAGES], ['.play', TWO_STAGES]],
  about: [['a', ARTWORK_CREDITS]],
});

function expectedSystemState({ page, state }) {
  const fragment = state.startsWith('#') ? state.slice(1) : '';
  const [product, tiles] = PRODUCTS[fragment] ?? [];
  if (page === DESIGN) {
    if (!fragment) return { title: 'The design system', heading: 'One base, four sets', specimens: [['#who .has-table']] };
    const heading = product ?? DESIGN_HEADINGS[fragment];
    const specimens = DESIGN_SPECIMENS[fragment];
    if (!heading || !specimens) throw new Error('No design specimen for ' + fragment);
    return { title: 'The design system', heading, specimens };
  }
  if (page !== SOUNDS) throw new Error('No System state expectation for ' + page);
  return {
    title: 'Cloud sounds',
    heading: product ?? 'Sounds',
    specimen: '.snd-play',
    count: tiles ?? Object.values(PRODUCTS).reduce((total, [, count]) => total + count, 0),
    mute: state === MUTE,
  };
}

function installSoundProbe() {
  const starts = [];
  const prototypes = [OscillatorNode.prototype, AudioBufferSourceNode.prototype];
  const originals = prototypes.map(prototype => prototype.start);
  prototypes.forEach((prototype, index) => {
    const start = originals[index];
    prototype.start = function (...args) {
      if (this.context instanceof AudioContext) starts.push(this.constructor.name);
      return start.apply(this, args);
    };
  });
  window.systemSoundProbe = {
    take: () => starts.splice(0),
    restore: () => {
      prototypes.forEach((prototype, index) => { prototype.start = originals[index]; });
      delete window.systemSoundProbe;
    },
  };
}

async function checkSoundToggle(tab, page) {
  await tab.js('(' + installSoundProbe + ')()');
  try {
    const tile = 'document.querySelector(' + JSON.stringify(PRESS_SAMPLE) + ')';
    assert.ok(await tab.press(tile), 'The muted sample button should be usable');
    assert.deepEqual(await page.read(() => window.systemSoundProbe.take()), [], 'N126 a muted press must be silent');
    await page.read(() => window.FamilySound.set(true));
    assert.ok(await tab.press(tile), 'The enabled sample button should be usable');
    assert.deepEqual(await page.read(() => window.systemSoundProbe.take()), ['AudioBufferSourceNode'],
      'N126 the selected press schedules exactly one live sample');
    assert.deepEqual(await page.read(() => [...document.querySelectorAll('.snd-row.is-playing .snd-play')]
      .map(button => button.dataset.of)), ['cloudsoup'], 'N126 only the selected tile plays');
  } finally {
    await tab.js('window.systemSoundProbe.restore()');
  }
}

async function withSystemPage(path, measure) {
  const { b } = roots('system', [], { comparison: false });
  const tab = await browser(PORT, { steady: true, watchConsole: true });
  const page = addressPage(tab);
  try {
    for (const [view, width, height] of VIEWS) {
      await page.setViewport({ width, height, mobile: view === '360' });
      await page.open(b.url(path));
      await page.read(() => document.fonts.ready.then(() => true));
      await measure(page, b, width, height);
      page.clean();
    }
  } finally {
    await tab.close();
  }
}

function readButtonFamilies(scope) {
  return Object.fromEntries([...document.querySelectorAll(scope)]
    .flatMap(section => [...section.querySelectorAll('[data-button-family]')])
    .map(family => [family.dataset.buttonFamily, [...family.querySelectorAll('[data-button-kind]')]
      .map(kind => kind.textContent.trim())]));
}

function readControlStates(product, selector) {
  const iframe = document.querySelector('#b-button [data-button-family="' + product + '"] iframe');
  const doc = iframe.contentDocument;
  const gallery = doc?.querySelector('.specimen-gallery');
  if (!gallery || !Number(iframe.height) || Number(iframe.height) < gallery.getBoundingClientRect().height) return null;
  const view = iframe.contentWindow;
  return [...gallery.querySelectorAll('.specimen-kind')].map((section, index) => {
    const samples = [...section.querySelectorAll('[data-state]')];
    const visible = samples.every(row => {
      const control = row.querySelector(selector[index]);
      if (!control?.checkVisibility({ visibilityProperty: true })) return false;
      const bounds = control.getBoundingClientRect();
      return bounds.left >= 0 && bounds.right <= view.innerWidth;
    });
    const focus = section.querySelector('[data-state="focus"] ' + selector[index]);
    const outline = focus && view.getComputedStyle(focus.closest('.field') ?? focus).outlineStyle;
    return { name: section.querySelector('h2').textContent, states: samples.map(row => row.dataset.state), visible, outline };
  });
}

function contrastFindings() {
  const CHANNEL_MAX = 255;
  const LINEAR_KNEE = 0.04045;
  const LINEAR_SLOPE = 12.92;
  const GAMMA_OFFSET = 0.055;
  const GAMMA_SCALE = 1.055;
  const GAMMA = 2.4;
  const WEIGHTS = [0.2126, 0.7152, 0.0722];
  const FLARE = 0.05;
  const READABLE = 4.5;
  const luminance = colour => colour.match(/\d+/g).map(Number).map(value => value / CHANNEL_MAX)
    .map(channel => channel <= LINEAR_KNEE ? channel / LINEAR_SLOPE : ((channel + GAMMA_OFFSET) / GAMMA_SCALE) ** GAMMA)
    .reduce((sum, channel, index) => sum + channel * WEIGHTS[index], 0);
  const rows = [...document.querySelectorAll('.matrix tbody tr')];
  if (!rows.length) return ['No contrast pairs'];
  for (const row of rows) row.closest('details').open = true;
  return rows.flatMap(row => {
    const {color, backgroundColor} = getComputedStyle(row.querySelector('.chipx'));
    const [dark, light] = [luminance(color), luminance(backgroundColor)].sort((a, b) => a - b);
    const ratio = (light + FLARE) / (dark + FLARE);
    const printed = row.cells[1].firstChild.textContent.trim();
    const readable = Number(row.cells[2].textContent) >= READABLE;
    return printed === ratio.toFixed(1) && (!readable || ratio >= READABLE) ? [] :
      [row.cells[0].textContent.trim() + ' printed ' + printed + ', expected ' + ratio.toFixed(1)];
  });
}

function playedSounds() {
  const banks = JSON.parse(document.querySelector('#snd-data').textContent).products;
  const ids = Object.fromEntries(banks.map(({id}) => [id, []]));
  const calls = [];
  const failures = [];
  const originals = new Map();
  try {
    for (const {api, method} of banks) {
      if (originals.has(api)) continue;
      const member = method || 'play';
      const original = window[api][member];
      originals.set(api, { member, original });
      window[api][member] = function (...args) {
        calls.push([api, ...args]);
        return original.apply(this, args);
      };
    }
    for (const tile of document.querySelectorAll('.snd-play')) {
      const {of, sound} = tile.dataset;
      const {api, method} = banks.find(bank => bank.id === of);
      ids[of].push(sound);
      tile.click();
      const actual = calls.splice(0);
      if (JSON.stringify(actual) !== JSON.stringify([method ? [api] : [api, sound]]) ||
          !tile.closest('.snd-row').classList.contains('is-playing')) failures.push(of + ':' + sound);
    }
    return { ids, failures };
  } finally {
    for (const [api, {member, original}] of originals) window[api][member] = original;
  }
}

describe('System registered states', () => {
  it('N124 matches the addressed document and specimen at both widths', async context => {
    const registrations = registeredAddresses('system');
    assert.equal(registrations.length, EXPECTED_STATES);
    const { b } = roots('system', [], { comparison: false });
    const tab = await browser(PORT, { steady: true, watchConsole: true });
    const page = addressPage(tab);
    try {
      for (const [name, width, height] of VIEWS) {
        await page.setViewport({ width, height, mobile: name === '360' });
        for (const row of registrations) {
          const address = knownAs(row);
          const shared = Object.hasOwn(PRODUCTS, row.state.slice(1));
          const plays = row.page === SOUNDS && row.state === MUTE;
          const cases = shared ? 'N124 / N125' : plays ? 'N124 / N126' : 'N124';
          await context.test(`${cases} ${address} at ${width} × ${height}`, async () => {
            const expected = expectedSystemState(row);
            assert.ok(expected.heading, 'The registered state needs a distinguishing heading');
            await page.open(b.url(row.page, row.state));
            await page.read(() => document.fonts.ready.then(() => true));
            await page.until(readSystemState, address + ' did not show ' + expected.heading, address, expected);
            if (shared) {
              const other = row.page === DESIGN ? SOUNDS : DESIGN;
              assert.equal(await page.read(readSystemState, other + row.state, expected), false,
                'N125 a shared fragment on ' + row.page + ' cannot stand for ' + other);
            }
            if (plays) await checkSoundToggle(tab, page);
            page.clean();
          });
        }
      }
    } finally {
      await tab.close();
    }
  });
  it('SY.01 shows the approved button families in the overview and product sets', async () => {
    await withSystemPage(DESIGN, async page => {
      const expected = {
        cloudsoup: ['Button', 'Mark', 'Service button', 'Search Field'],
        cloudballoon: ['Main', 'Quiet', 'Stop'],
        cloudforest: ['Action', 'Tool', 'Quiet', 'Leave'],
        cloudsunset: ['Main', 'Quiet', 'Tile'],
      };
      assert.deepEqual(await page.read(readButtonFamilies, '#b-button'), expected);
      assert.deepEqual(await page.read(readButtonFamilies, 'main > .product'), expected);
      assert.equal(await page.read(() => document.querySelectorAll('#b-chip .chip').length), 0);
      const selectors = {
        cloudsoup: ['.areas-button', '.web-search-mark', '.step', '.field input'],
        cloudballoon: ['.btn', '.btn-quiet', '[data-do="leave"]'],
        cloudforest: ['.set-next', '.tool', '.btn-quiet', '.btn-leave'],
        cloudsunset: ['.find-clear', '.dial-back', '.cell-press'],
      };
      for (const [product, names] of Object.entries(expected)) {
        await page.read(id => {
          const family = document.querySelector('#b-button [data-button-family="' + id + '"]');
          family.open = true;
          family.scrollIntoView({ block: 'center' });
        }, product);
        const states = await page.until(readControlStates, product + ' specimens did not size', product, selectors[product]);
        assert.deepEqual(states.map(({ name, visible, outline }) => [name, visible, outline]),
          names.map(name => [name, true, 'solid']));
        for (const control of states) {
          const interaction = ['rest', 'hover', 'press', 'focus'];
          assert.deepEqual(control.states.slice(0, interaction.length), interaction);
        }
        await page.read(id => { document.querySelector('#b-button [data-button-family="' + id + '"]').open = false; }, product);
      }
    });
  });

  it('SY.02 lands every registered hash below the sticky navigation without document overflow', async () => {
    await withSystemPage(DESIGN, async (page, built, width, height) => {
      for (const { page: path, state } of registeredAddresses('system')) {
        await page.open(built.url(path, state));
        await page.read(() => document.fonts.ready.then(() => true));
        const layout = await page.read(() => {
          const nav = document.querySelector('.sh-nav').getBoundingClientRect();
          const target = document.getElementById(location.hash.slice(1));
          const heading = target?.querySelector('h2, h3')?.getBoundingClientRect();
          return { scrollWidth: document.documentElement.scrollWidth,
            visible: !location.hash || Boolean(heading && heading.top >= Math.min(nav.bottom, nav.height) - 1 &&
              heading.bottom <= innerHeight) };
        });
        assert.deepEqual(layout, { scrollWidth: width, visible: true }, path + state + ' at ' + width + ' × ' + height);
      }
    });
  });

  it('SY.03 explains the palette without manually entered colours or ratios', async () => {
    await withSystemPage(DESIGN, async page => {
      const reasons = await page.read(() => [...document.querySelectorAll('.reasons li')].map(row => row.textContent));
      const manualValues = /#[\da-f]{6}|\d(?:\.\d+)?:1/i;
      assert.deepEqual(reasons.filter(reason => manualValues.test(reason)), []);
      const palette = JSON.parse(readFileSync(new URL('../../src/family/tokens/palettes.tokens.json', import.meta.url))).items;
      const colors = new Map(palette.filter(block => block.selector?.startsWith('[data-product='))
        .flatMap(block => block.tokens.filter(token => token.name)
          .map(token => [block.selector.split('"')[1] + '/' + token.name.slice(2), token.$value])));
      const swatches = await page.read(() => [...document.querySelectorAll('[data-palette]')]
        .map(code => [code.dataset.palette, code.textContent]));
      assert.ok(swatches.length > 0);
      assert.deepEqual(swatches.filter(([role, value]) => colors.get(role) !== value), []);
      const scale = JSON.parse(readFileSync(new URL('../../src/family/tokens/scale.tokens.json', import.meta.url))).items;
      const durations = new Map(scale.flatMap(block => block.tokens).filter(token => token.$type === 'duration')
        .map(token => [token.name, parseFloat(token.$value)]));
      const motions = await page.read(() => [...document.querySelectorAll('.mo .spec')]
        .map(row => [Number.parseFloat(row.textContent), row.querySelector('code').textContent]));
      assert.ok(motions.length > 0);
      assert.deepEqual(motions.filter(([duration, token]) => duration !== durations.get(token)), []);
    });
  });

  it('SY.04 gives each rendered contrast ratio to one decimal and checks readable text', async () => {
    await withSystemPage(DESIGN, async page => {
      assert.deepEqual(await page.read(contrastFindings), []);
    });
  });

  it('SY.05 lists and plays each registered sound by name', async () => {
    await withSystemPage(SOUNDS, async page => {
      await page.until(() => document.documentElement.dataset.sounds === 'ready', 'Sound bank did not load');
      const forest = JSON.parse(readFileSync(new URL('../../src/apps/cloudforest/config/sounds.json', import.meta.url))).sounds;
      const expected = { cloudsoup: ['press'], cloudballoon: ['soft', 'choose', 'right', 'wrong', 'climb', 'late', 'summit', 'puff'],
        cloudforest: Object.keys(forest), cloudsunset: ['press'] };
      const { ids, failures } = await page.read(playedSounds);
      assert.deepEqual(Object.fromEntries(Object.entries(ids).map(([id, names]) => [id, names.sort()])),
        Object.fromEntries(Object.entries(expected).map(([id, names]) => [id, names.sort()])));
      assert.deepEqual(failures, []);
    });
  });

  it('SY.06 opens links leaving System in new tabs and keeps robots, spacing and focus', async () => {
    await withSystemPage(DESIGN, async (page, built) => {
      for (const path of [DESIGN, SOUNDS]) {
        await page.open(built.url(path));
        assert.deepEqual(await page.read(() => [...document.links].filter(link =>
          !link.getAttribute('href').startsWith('#') && !['index.html', 'sounds.html'].includes(link.getAttribute('href')) &&
          (link.target !== '_blank' || !link.relList.contains('noopener'))).map(link => link.textContent.trim())), []);
        assert.deepEqual(await page.read(() => [...document.querySelectorAll('meta')].filter(meta => /index/.test(meta.content))
          .map(({name, content}) => [name, content])), [
          ['robots', 'noindex, nofollow, noarchive, nosnippet'],
        ]);
        await page.key('Tab');
        assert.equal(await page.read(() => getComputedStyle(document.activeElement).outlineStyle), 'solid');
        assert.deepEqual(await page.read(() => {
          const links = [...document.querySelectorAll('.sh-nav a')].map(link => link.getBoundingClientRect());
          return links.flatMap((first, index) => links.slice(index + 1).filter(second =>
            first.left < second.right && second.left < first.right &&
            first.top <= second.bottom && second.top <= first.bottom).map(() => index));
        }), []);
      }
    });
  });

  it('SY.07 names the same button families as the generated product sheets', async () => {
    await withSystemPage(DESIGN, async page => {
      const live = await page.read(readButtonFamilies, '#b-button');
      const products = Object.keys(PRODUCTS);
      const documented = Object.fromEntries(products.map(product => {
        const html = readFileSync(new URL('../../docs/' + product + '/ui-design-system.html', import.meta.url), 'utf8');
        return [product, /<table data-button-family>[\s\S]*?<\/table>/.exec(html)?.[0]
          .match(/<th scope="row">[^<]+/g).map(cell => cell.split('>').at(-1)) ?? []];
      }));
      assert.deepEqual(live, documented);
      assert.deepEqual(Object.keys(live), products);
      const familyFile = new URL('../../docs/family/ui-design-system.html', import.meta.url);
      const headings = Object.fromEntries(Object.entries(PRODUCTS).map(([id, [title]]) => [title, id]));
      const tokens = [...walk(parse(readFileSync(familyFile, 'utf8')))].filter(row => row.name === 'tr' && row.attributes['data-token']);
      const documentedColors = new Map(tokens.flatMap(row => {
        const [name, product, , value] = row.children.filter(cell => cell.type === 'element').map(textOf);
        return headings[product] && value ? [[headings[product] + '/' + name.slice(2), value]] : [];
      }));
      const liveColors = await page.read(() => [...document.querySelectorAll('[data-palette]')]
        .map(swatch => [swatch.dataset.palette, swatch.textContent]));
      assert.ok(liveColors.length > 0);
      assert.deepEqual(liveColors.filter(([role, value]) => documentedColors.get(role) !== value), []);
    });
  });

});
