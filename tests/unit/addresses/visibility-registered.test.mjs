// Give the readiness predicate the screen and viewport requested by an address.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { Script } from 'node:vm';
import { forestStateLabels, reachedState, readSystemState, registeredAddresses } from '../../addresses/registered.mjs';

const PRODUCT = 'cloudsoup';
const FOREST_LABELS = forestStateLabels(fileURLToPath(new URL('../../../',import.meta.url)));
const STORAGE = 'cloudsoup/storage/index.html';
const SEARCH = STORAGE + '?q=s3';
const DRAWER = STORAGE + '?drawer=open';
const ABOUT = STORAGE + '?dialog=about';
const S3 = 'cloudsoup/storage/amazon-s3/index.html';
const EFS = 'cloudsoup/storage/amazon-efs/index.html';
const S3_NAME = 'Amazon Simple Storage Service';
const EFS_NAME = 'Amazon Elastic File System';
const BALLOON_REVIEW = 'cloudballoon/index.html?state=question&q=5&steps=12';
const FOREST_END = 'cloudforest/index.html?screen=end&seats=3';
const SUNSET_DATE = 'cloudsunset/index.html?at=2026-12';
const SYSTEM_SOUNDS = 'system/sounds.html#cloudsoup';
const SYSTEM_DESIGN = 'system/index.html#cloudsoup';
const SOUP_S3_RESULTS = ['storage/amazon-s3', 'security/amazon-macie', 'analytics/amazon-athena',
  'analytics/aws-lake-formation', 'migration/aws-transfer-family'];
const SOURCES_REVIEW = { id: 'aws-verified-access-application-requests' };
const PAIRED_REVIEW_IDS = {
  picktwo: 'aws-amplify/use-2#component-to-job',
  'longest-pair': 'amazon-ecr/constraint-1#setting',
  longstem: 'amazon-data-firehose/use-1#compose',
  'paired-evidence': 'aws-batch/purpose-3#component-to-job',
  evidence: 'amazon-efs-shared-nfs-service',
};
const PAIRED_VERDICT_DESTINATIONS = {
  'paired-evidence': [
    '../cloudsoup/compute/aws-batch/index.html', 'https://docs.aws.amazon.com/batch/latest/userguide/batch_components.html',
    '../cloudsoup/compute/aws-batch/index.html', 'https://docs.aws.amazon.com/batch/latest/userguide/batch_components.html',
  ],
  evidence: [
    '../cloudsoup/storage/amazon-efs/index.html', 'https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html',
  ],
};
const SOURCES_DESTINATIONS = [
  '../cloudsoup/networking/aws-verified-access/index.html',
  'https://docs.aws.amazon.com/verified-access/latest/ug/what-is-verified-access.html',
];
const painted = { closest: () => null, checkVisibility: () => true };

function heading(id, name) {
  return { id: id + '--name', textContent: name, querySelectorAll: () => [{ textContent: name }] };
}

function inDocument(operation, { elements, list = {}, ids = {}, expectedError, ...state }, ...args) {
  const document = {
    querySelector: selector => elements[selector] ?? null,
    querySelectorAll: selector => list[selector] ?? [],
    getElementById: id => ids[id] ?? null,
    ...state,
  };
  const run = new Script('(' + operation + ')').runInNewContext({
    document, URL, decodeURIComponent, location: state.location, CSS: { escape: value => value },
  });
  if (expectedError) {
    assert.throws(() => run(...args), expectedError);
    return false;
  }
  let result;
  assert.doesNotThrow(() => { result = run(...args); }, 'The address predicate should report a decision');
  return result;
}

function reached(address, { phone = true, without = [], states = {}, title = 'Storage · Cloud Soup', ids = {}, hash = '', destinations = SOUP_S3_RESULTS } = {}) {
  const elements = {
    '#find': { value: 's3' },
    '#search-status': { textContent: '5 found' },
    '#drop[data-part-state=ready]': {},
    '#results .results > li, #no-cards:not([hidden]) .nocard, #empty:not([hidden])': painted,
    ...(address === S3 || address === EFS ? { '#bar': { hidden: false } } : {}),
    'main :is(h1, h2):not(#search-status, #results *)': heading('storage', 'Storage'),
    ...states,
  };
  for (const selector of without) delete elements[selector];
  const links = destinations.map(destination => ({ ...painted, href: 'file:///built/cloudsoup/' + destination + '/index.html' }));
  return inDocument(reachedState, { title, elements, ids, location: { hash, href: 'file:///built/' + address },
    list: { '#results .results > li a.ov-name': links } }, { product: PRODUCT, address, phone });
}

function balloonAt(address, { world = {}, elements = {}, reading = false, counterPattern = 'Question {n} of {m}', reviewCases = { question: { id: 'review-question' } }, expectedError } = {}) {
  const catalogue = { review: { length: 8, misses: [1, 4, 6] }, reviewCases };
  return inDocument(reachedState, {
    elements: {
      '.world': { classList: { contains: name => name === 'settled' }, dataset: { state: 'question', steps: '12', ...world } },
      '#catalogue': { textContent: JSON.stringify(catalogue) },
      '#script-words': { textContent: JSON.stringify({ 'question.counter': counterPattern }) },
      ...elements,
    },
    documentElement: { classList: { contains: value => value === 'no-js' && reading } },
    expectedError,
  }, { product: 'cloudballoon', address, phone: true });
}

function reachedBalloon({ counter = 'Question 5 of 12', question = 'review-question', choices = 3, verdict = false, timer = true,
  stem = 'Which service fits?', address = BALLOON_REVIEW, world = {}, counterPattern, expectedError } = {}) {
  const card = {
    classList: { contains: state => state === 'has-verdict' && verdict },
    dataset: { question },
    querySelector: selector => ({
      '.stem': { textContent: stem },
      '.counter': { textContent: counter },
      '.timer:not([hidden])': timer ? painted : null,
    })[selector],
    querySelectorAll: selector => selector === '.choice' ? Array(choices).fill({}) : [],
  };
  return balloonAt(address, { world, counterPattern, expectedError, elements: { '.question.is-current[data-question]': card } });
}

function balloonPickAt(state, { partial = false, chosen = 2, disabled = false, confirm = true } = {}) {
  const counter = state === 'picktwo' ? 'Question 6 of 8' : 'Question 3 of 8';
  const question = PAIRED_REVIEW_IDS[state];
  const card = {
    classList: { contains: () => false },
    dataset: { question },
    querySelector: selector => ({
      '.stem': { textContent: 'Which two services fit?' },
      '.counter': { textContent: counter },
      '.timer:not([hidden])': painted,
      '.confirm-two:not([hidden])': confirm ? { getAttribute: () => String(disabled) } : null,
    })[selector],
    querySelectorAll: selector => ({ '.choice[data-state=picked]': Array(chosen).fill({}), '.choice': Array(4).fill({}) }[selector] ?? []),
  };
  const address = 'cloudballoon/index.html?state=' + state + (partial ? '&picked=1' : '');
  return balloonAt(address, {
    world: { steps: '8' }, reviewCases: { [state]: { id: question } }, elements: { '.question.is-current[data-question]': card },
  });
}

function balloonVerdictAt({ state = 'paired-evidence', verdict = 'right', answerOpen = true, plate = true,
  sourceMarker = true, ariaMarker = true, counter = 'Question 3 of 8',
  outcome = 'is-' + verdict, question = PAIRED_REVIEW_IDS[state] ?? 'review-pair',
  reviewCases = { [state]: { id: question } }, destinations = PAIRED_VERDICT_DESTINATIONS[state] ?? ['/soup.html'] } = {}) {
  const card = {
    classList: { contains: name => ['has-verdict', outcome].includes(name) },
    dataset: { question },
    querySelector: selector => ({
      '.stem': { textContent: 'Which services fit?' },
      '.counter': { textContent: counter },
      '.answer': { open: answerOpen },
    })[selector],
    querySelectorAll: selector => {
      if (selector === '.choices > li > .choice-explanation > .choice-say') return Array(plate ? 4 : 0).fill({});
      if (selector.endsWith('.source-link:not([data-web-search])')) return destinations.map(href => ({
        getAttribute: key => key === 'href' ? href : null,
        hasAttribute: name => ({ 'data-stands-on': sourceMarker, 'data-field-aria': ariaMarker })[name] ?? false,
      }));
      if (selector === '.choice') return Array(4).fill({});
      return [];
    },
  };
  const address = 'cloudballoon/index.html?state=' + state;
  const phase = verdict === 'late' ? 'wrong' : verdict;
  return balloonAt(address, { world: { steps: '8', state: phase }, reviewCases, elements: { '.question.is-current[data-question]': card } });
}

function forestAt(address, { screen = 'play', elements = {}, list, opening = false, scripted = true } = {}) {
  return inDocument(reachedState, {
    elements: { main: { dataset: { screen } },
      '#game-data': {textContent:JSON.stringify({shared:{owlVariants:{'ended.decks-spent':['The last deck ran out.']}}})}, ...elements },
    list,
    documentElement: {
      classList: { contains: name => name === 'js' ? scripted : name === 'unrelated' },
      hasAttribute: name => name === 'data-opening-table' && opening,
    },
  }, { product: 'cloudforest', address, phone: true, forestLabels: FOREST_LABELS });
}

function reachedForestEnd({ game = 'last-card', places = ['1', '2', '2'], score = '0', right = '2', address = FOREST_END } = {}) {
  const rows = places.map(place => ({
    dataset: { place, score, right },
    querySelector: () => ({ textContent: 'A player' }),
  }));
  return forestAt(address, {
    screen: 'end',
    elements: {
      '#end': { dataset: { game } },
      '#end-again': painted, '#end-other': painted,
    },
    list: { '#end .end-seat': rows },
  });
}

function reachedSunset(date, { address = SUNSET_DATE, slider = '30', expanded = null, alsoExpanded = false, dateText, hash = '', elements = {}, live = true } = {}) {
  const words = { start: '2026-11-01', span: 90, checkedOn: '2026-11-24', anchors: { alias: 'canonical' },
    day: '{day} {month} {year}', months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  const openRows = [expanded, alsoExpanded && 'other'].filter(Boolean);
  const ids = Object.fromEntries(['canonical', 'other'].map(id => [id, { querySelector: () => openRows.includes(id) }]));
  const label = { '2026-11-01': '1 Nov 2026', '2026-11-24': '24 Nov 2026',
    '2026-12-01': '1 Dec 2026', '2026-12-02': '2 Dec 2026' }[date];
  return inDocument(reachedState, {
    elements: {
      'main h2': { textContent: 'The register' },
      '#sunset-words': { textContent: JSON.stringify(words) },
      '#when': { value: slider },
      '.dial-date': { ...painted, dateTime: date, textContent: dateText ?? label },
      ...elements,
    },
    ids,
    list: { 'main .row:has(.row-knob[aria-expanded=true])': openRows.map(id => ({ id })) },
    location: { hash },
    documentElement: { classList: { contains: name => name === 'is-live' && live } },
  }, { product: 'cloudsunset', address, phone: false });
}

function systemSound({ path = SYSTEM_SOUNDS, title = 'Cloud sounds', heading = 'Cloud Soup', count = 1,
  marker = 'ready', level = '3 dB', hasSample = true, actual = {}, levels = 1, paintedHeading = true, mute = false } = {}) {
  const selector = '.snd-play';
  const specimens = {
    ':is(h2, h3)': { checkVisibility: () => paintedHeading, textContent: heading },
    [selector]: hasSample ? {} : null,
  };
  const target = {
    querySelector: name => specimens[name] ?? null,
    querySelectorAll: name => name === selector ? Array(count).fill({}) : Array(levels).fill({ textContent: level }),
  };
  const url = new URL(path, 'file:///build/');
  return inDocument(readSystemState, {
    title,
    elements: {},
    location: { pathname: url.pathname, hash: url.hash, search: url.search, ...actual },
    ids: {
      cloudsoup: target,
      'snd-data': { textContent: JSON.stringify({ words: { unavailable: 'Sound unavailable' } }) },
    },
    documentElement: { dataset: { sounds: marker } },
  }, SYSTEM_SOUNDS, { title: 'Cloud sounds', heading: 'Cloud Soup', specimen: selector, count: 1, mute });
}

describe('Registered addresses', () => {
  describe('Registered state of Cloud Soup', () => {
    for (const phone of [true, false]) {
      for (const [address, service, name, exchangedName] of [
        [S3, 'amazon-s3', S3_NAME, EFS_NAME],
        [EFS, 'amazon-efs', EFS_NAME, S3_NAME],
      ]) {
        it(`N116 ${service} refuses the other Storage heading at the ${phone ? 'phone' : 'desktop'} width`, () => {
          const title = name + ' · Storage · Cloud Soup';
          const shown = text => ({ phone, title, states: { 'main :is(h1, h2):not(#search-status, #results *)': heading(service, text) } });
          assert.equal(reached(address, shown(name)), true, 'the correct service heading');
          assert.equal(reached(address, shown(exchangedName)), false, 'the exchanged service heading');
        });
      }
    }

    it('reads the address and phone width passed separately by the browser', () => {
      const elements = {
        'main :is(h1, h2):not(#search-status, #results *)': heading('storage', 'Storage'),
      };
      const reached = phone => inDocument(reachedState, { title: 'Storage · Cloud Soup', elements },
        'cloudsoup', DRAWER, phone);
      assert.equal(reached(false), true);
      assert.equal(reached(true), false);
    });

    it('requires the reading-order bar on cards and no bar on area pages', () => {
      const shown = { title: S3_NAME + ' · Storage · Cloud Soup',
        states: { 'main :is(h1, h2):not(#search-status, #results *)': heading('amazon-s3', S3_NAME) } };
      assert.equal(reached(S3, shown), true);
      assert.equal(reached(S3, { ...shown, without: ['#bar'] }), false);
      assert.equal(reached(STORAGE), true);
      assert.equal(reached(STORAGE, { states: { '#bar': { hidden: false } } }), false);
    });

    it('requires the phone search layer and a loaded, painted result at both widths', () => {
      const states = { '#search.open': { checkVisibility: () => true, closest: () => null } };
      const without = ['#results .results > li, #no-cards:not([hidden]) .nocard, #empty:not([hidden])'];
      assert.equal(reached(SEARCH), false);
      assert.equal(reached(SEARCH, { states }), true);
      assert.equal(reached(SEARCH, { phone: false }), true);
      assert.equal(reached(SEARCH, { states, without }), false);
      assert.equal(reached(SEARCH, { states, without: ['#drop[data-part-state=ready]'] }), false);
      assert.equal(reached(SEARCH, { states, without: ['#search-status'] }), false);
      assert.equal(reached(SEARCH, { states: { ...states, '#find': { value: 'efs' } } }), false);
    });

    it('N127 accepts the desktop results heading beside the addressed overview', () => {
      const states = { 'main :is(h1, h2)': heading('results-storage', 'Storage') };
      assert.equal(reached(SEARCH, { phone: false, states }), true);
    });

    it('requires the phone navigation and its exit to share a modal', () => {
      const states = { '#drawer[role=dialog][aria-modal=true] #services[aria-expanded=true]': {},
        '#drawer[role=dialog][aria-modal=true] #side.open': {} };
      assert.equal(reached(DRAWER), false);
      assert.equal(reached(DRAWER, { states }), true);
      assert.equal(reached(DRAWER, { phone: false }), true);
      assert.equal(reached(DRAWER, { states, without: ['#drawer[role=dialog][aria-modal=true] #side.open'] }), false);
      assert.equal(reached(DRAWER, { states, without: ['#drawer[role=dialog][aria-modal=true] #services[aria-expanded=true]'] }), false);
    });

    it('waits for About to turn the static reading into a modal', () => {
      assert.equal(reached(ABOUT, { states: { '#about': { open: true } } }), false);
      assert.equal(reached(ABOUT, { states: { '#about:modal[open]': {} } }), true);
    });

    it('N127 requires the heading to identify the requested card even when all visible lettering matches', () => {
      const title = S3_NAME + ' · Storage · Cloud Soup';
      const states = { 'main :is(h1, h2):not(#search-status, #results *)': heading('amazon-efs', S3_NAME) };
      assert.equal(reached(S3, { title, states }), false);
    });

    it('N127 refuses the area name in the card’s service lettering', () => {
      const states = { 'main :is(h1, h2):not(#search-status, #results *)': heading('amazon-s3', 'Storage') };
      assert.equal(reached(S3, { title: S3_NAME + ' · Storage · Cloud Soup', states }), false);
    });

    it('N127 refuses an unrelated card in the valid mobile search shelf', () => {
      const states = { '#search.open': painted };
      assert.equal(reached(SEARCH, { states, destinations: ['storage/amazon-efs', ...SOUP_S3_RESULTS.slice(1)] }), false);
    });

    it('N127 accepts reordered title slots in the interface-word build', () => {
      const title = 'Storage ⟦x⟧ Cloud Soup ⟦x⟧ ' + S3_NAME;
      const states = { 'main :is(h1, h2):not(#search-status, #results *)': heading('amazon-s3', S3_NAME) };
      assert.equal(reached(S3, { title, states }), true);
    });

    it('N127 uses the current overview for the home and rejects empty headings', () => {
      assert.equal(reached('cloudsoup/index.html'), true);
      assert.equal(reached(STORAGE, { states: { 'main :is(h1, h2):not(#search-status, #results *)': heading('storage', '') } }), false);
      assert.equal(reached(STORAGE, { states: { 'main :is(h1, h2):not(#search-status, #results *)': heading('storage', 'Computing') } }), false);
    });

    it('N127 accepts the readable and decorative forms of the same card lettering', () => {
      const lettered = {
        ...heading('amazon-efs', EFS_NAME),
        textContent: EFS_NAME + EFS_NAME,
        querySelectorAll: () => [{ textContent: EFS_NAME }, { textContent: EFS_NAME }],
      };
      assert.equal(reached(EFS, { title: EFS_NAME + ' · Storage · Cloud Soup', states: { 'main :is(h1, h2):not(#search-status, #results *)': lettered } }), true);
    });

    it('N117 a term fragment must find the named row open at the requested address', () => {
      const address = 'cloudsoup/terms/index.html#term-nfs';
      const states = { 'main :is(h1, h2):not(#search-status, #results *)': heading('terms', 'The terms') };
      const observed = { states, title: 'The terms · Cloud Soup', hash: '#term-nfs' };
      const ids = { 'term-nfs': { querySelector: () => true } };
      assert.equal(reached(address, { ...observed, ids }), true);
      assert.equal(reached(address, { ...observed, ids, hash: '#term-cidr-block' }), false);
      assert.equal(reached(address, observed), false);
      assert.equal(reached(address, { ...observed, ids: { 'term-nfs': { querySelector: () => false } } }), false);
      assert.equal(reached(STORAGE + '#ov-one', { hash: '#ov-one', ids: { 'ov-one': { querySelector: () => null } } }), true);
    });
  });

  describe('Registered state of Cloud Balloon', () => {
    it('N129 identifies the review question and both counter values', () => {
      assert.equal(reachedBalloon(), true);
      assert.equal(reachedBalloon({ counter: 'Question 4 of 12' }), false);
      assert.equal(reachedBalloon({ counter: 'Question 5 of 8' }), false);
      assert.equal(reachedBalloon({ question: 'other-question' }), false);
      assert.equal(reachedBalloon({ choices: 2 }), false);
      assert.equal(reachedBalloon({ verdict: true }), false);
      assert.equal(reachedBalloon({ timer: false }), false);
      assert.equal(reachedBalloon({ stem: '' }), false);
      assert.equal(reachedBalloon({ world: { state: 'right' } }), false);
      assert.equal(reachedBalloon({ counter: 'Question 5 of 8', world: { steps: '8' } }), false);
    });

    it('N129 accepts a counter with the length before the position', () => {
      const counterPattern = '⟦Q⟧ {m} ⟦o⟧ {n}';
      assert.equal(reachedBalloon({ counterPattern, counter: '⟦Q⟧ 12 ⟦o⟧ 5' }), true);
      assert.equal(reachedBalloon({ counterPattern, counter: '⟦Q⟧ 5 ⟦o⟧ 12' }), false);
    });

    it('N129 a completed question counter needs two whole-number slots', () => {
      const expectedError = /missing position or length in question.counter/;
      for (const counterPattern of ['Only {n}', 'Only {m}', null]) {
        assert.equal(reachedBalloon({ counterPattern, expectedError }), false);
      }
      const address = 'cloudballoon/index.html?state=question';
      assert.equal(reachedBalloon({ address, world: { steps: '2' }, counter: 'Question 2 of 2' }), true);
      assert.equal(reachedBalloon({ address, world: { steps: '1' }, counter: 'Question 1 of 1' }), false);
      assert.equal(reachedBalloon({ address, world: { steps: '2.5' }, counter: 'Question 2.5 of 2.5' }), false);
    });

    it('N129 shows the third question of a default review', () => {
      const address = 'cloudballoon/index.html?state=question';
      assert.equal(reachedBalloon({ address, counter: 'Question 3 of 8', world: { steps: '8' } }), true);
      assert.equal(reachedBalloon({ address, counter: 'Question 4 of 8', world: { steps: '8' } }), false);
    });

    it('N129 the home and notice are both painted for a notice review', () => {
      const address = 'cloudballoon/index.html?state=home&notice=1';
      const world = { state: 'home' };
      const elements = { '#home button[data-area]': painted, '.family-notice:popover-open': painted };
      assert.equal(balloonAt(address, { world, elements }), true);
      assert.equal(balloonAt(address, { world, elements: { ...elements, '.family-notice:popover-open': null } }), false);
      assert.equal(balloonAt(address, { world, elements: { ...elements, '#home button[data-area]': null } }), false);
      assert.equal(balloonAt(address, { elements }), false);
    });

    it('N129 the no-script example shows its home and the About address opens its own dialog', () => {
      const home = 'cloudballoon/index.html';
      assert.equal(balloonAt(home + '?state=noscript', { reading: true, elements: { '#home': painted } }), true);
      assert.equal(balloonAt(home + '?state=noscript', { reading: true }), false);
      const elements = { '#home button[data-area]': painted, '#d-about': painted };
      const about = extra => balloonAt(home + '?state=home&dialog=about', { world: { state: 'home' }, elements: { ...elements, ...extra } });
      assert.equal(about({}), true);
      assert.equal(about({ '#d-about': null }), false);
    });

    it('N129 shows the selected setup area, quiz length and time', () => {
      const address = 'cloudballoon/index.html?state=setup&area=compute&length=60&time=120';
      const setup = (area, length, time) => balloonAt(address, { elements: {
        '#d-set': { ...painted, dataset: { area } },
        '#d-set input[name=len]:checked': { value: length },
        '#d-set input[name=time]:checked': { value: time },
      } });
      assert.equal(setup('compute', '60', '120'), true);
      assert.equal(setup('storage', '60', '120'), false);
      assert.equal(setup('compute', '40', '120'), false);
      assert.equal(setup('compute', '60', '60'), false);
    });

    it('N129 shows five right and three missed in the report and eight right on the summit', () => {
      const reached = (state, { right, missed, steps = '8', paintedEnd = true }) =>
        balloonAt('cloudballoon/index.html?state=' + state, { world: { state, steps }, elements: {
          '#end': paintedEnd ? painted : null,
          '#end-h .e-up': { textContent: (state === 'end' ? right : 5) + ' right.' },
          '#summit-h .e-up': { textContent: (state === 'summit' ? right : 8) + ' right.' },
          '#end .e-miss': { textContent: missed + ' missed.' },
        } });
      assert.equal(reached('end', { right: 5, missed: 3 }), true);
      assert.equal(reached('summit', { right: 8, missed: 0 }), true);
      assert.equal(reached('end', { right: 3, missed: 5 }), false);
      assert.equal(reached('end', { right: 5, missed: 0 }), false);
      assert.equal(reached('end', { right: 5, missed: 3, steps: '12' }), false);
      assert.equal(reached('summit', { right: 8, missed: 0, paintedEnd: false }), false);
    });

    it('N129 a paired review shows the exact pick count and Confirm availability', () => {
      assert.equal(balloonPickAt('picktwo'), true);
      assert.equal(balloonPickAt('picktwo', { chosen: 1 }), false);
      assert.equal(balloonPickAt('picktwo', { disabled: true }), false);
      assert.equal(balloonPickAt('picktwo', { partial: true, chosen: 1, disabled: true }), true);
      assert.equal(balloonPickAt('picktwo', { partial: true, chosen: 2, disabled: true }), false);
      assert.equal(balloonPickAt('longest-pair', { confirm: false }), false);
      assert.equal(balloonPickAt('longstem', { confirm: false }), true);
    });

    it('N129 a paired verdict explains and cites both correct choices', () => {
      assert.equal(balloonVerdictAt(), true);
      assert.equal(balloonVerdictAt({ plate: false }), false);
      assert.equal(balloonVerdictAt({ verdict: 'wrong' }), false);
      assert.equal(balloonVerdictAt({ outcome: 'is-wrong' }), false);
      assert.equal(balloonVerdictAt({ answerOpen: false }), false);
      assert.equal(balloonVerdictAt({ destinations: [] }), false);
      assert.equal(balloonVerdictAt({ destinations: [...PAIRED_VERDICT_DESTINATIONS['paired-evidence'], PAIRED_VERDICT_DESTINATIONS['paired-evidence'][1]] }), false);
      assert.equal(balloonVerdictAt({ sourceMarker: false }), false);
      assert.equal(balloonVerdictAt({ ariaMarker: false }), false);
      assert.equal(balloonVerdictAt({ state: 'evidence', verdict: 'wrong' }), true);
      assert.equal(balloonVerdictAt({ state: 'wrong140', verdict: 'wrong', counter: 'Question 4 of 8' }), true);
      assert.equal(balloonVerdictAt({ state: 'late', verdict: 'late' }), true);
      assert.equal(balloonVerdictAt({ state: 'right' }), true);
    });
    it('N129 the named sources review requires its declared question and exact destinations', () => {
      const reached = options => balloonVerdictAt({
        state: 'sources', question: SOURCES_REVIEW.id, reviewCases: { sources: SOURCES_REVIEW },
        destinations: SOURCES_DESTINATIONS, ...options,
      });
      assert.equal(reached(), true);
      assert.equal(reached({ reviewCases: {} }), false);
      assert.equal(reached({ question: 'another-question', reviewCases: {} }), false);
      assert.equal(reached({ question: 'another-question', reviewCases: { sources: { id: 'another-question' } } }), false);
      const wrong = SOURCES_DESTINATIONS.with(1, 'https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html');
      assert.equal(reached({ destinations: wrong }), false);
    });

  });

  describe('Registered state of Cloud Forest', () => {
    it('N130 identifies the end game, exact seat count, shared second place and scores', () => {
      assert.equal(reachedForestEnd(), true);
      assert.equal(reachedForestEnd({ game: 'collect' }), false);
      assert.equal(reachedForestEnd({ places: ['1', '2'] }), false);
      assert.equal(reachedForestEnd({ places: ['1', '2', '3'] }), false);
      assert.equal(reachedForestEnd({ score: 'wrong' }), false);
      assert.equal(reachedForestEnd({ right: 'wrong' }), false);
      assert.equal(reachedForestEnd({ places: ['1', '2'], address: 'cloudforest/index.html?screen=end&seats=2' }), true);
      assert.equal(reachedForestEnd({ places: ['1'], address: 'cloudforest/index.html?screen=end&seats=1' }), false);
      assert.equal(reachedForestEnd({ places: ['1', '2'], address: 'cloudforest/index.html?screen=end' }), false);
      assert.equal(reachedForestEnd({ places: ['1', '2', '3', '4'], address: 'cloudforest/index.html?screen=end' }), true);
    });

    it('N130 the Collect deck ending shows two shared first places with exact list entries', () => {
      const address = 'cloudforest/index.html?screen=end&game=collect&seats=4&end=decks&outcome=shared-first-2';
      const collect = ({ score, right, scoreText, rightText, endGame = 'collect', identifiesSeats = true, reason = 'The last deck ran out.' } = {}) =>
        forestAt(address, {
          screen: 'end',
          elements: { '#end': { dataset: { game: endGame } }, '#table': { dataset: { engine: 'collect' } }, '#end .end-owl': {textContent:reason}, '#end-again': painted, '#end-other': painted },
          list: { '#end .end-seat': [['1','1','3','3'],['3','1','3','3'],['2','3','2','2'],['4','4','1','1']]
            .map(([seat,place,entries,answers])=>({
              dataset:{seat:identifiesSeats ? seat : undefined,place,score:score ?? entries,right:right ?? answers},
              querySelector:selector=>({
                '.end-seat-name':{textContent:'Player '+seat},
                '.end-seat-score':{...painted,textContent:(scoreText ?? entries)+(entries==='1'?' entry filled':' entries filled')},
                '.end-seat-right':{...painted,textContent:(rightText ?? answers)+' right'},
              })[selector] ?? null,
            })) },
        });
      assert.equal(collect(), true);
      assert.equal(collect({ score: '99' }), false);
      assert.equal(collect({ reason: 'The list is complete.' }), false);
      assert.equal(collect({ right: '99' }), false);
      assert.equal(collect({ scoreText: '99' }), false);
      assert.equal(collect({ rightText: '99' }), false);
      assert.equal(collect({ endGame: null, score: '99' }), false);
      assert.equal(collect({ identifiesSeats: false }), false);
    });

    it('N130 the specified game and seats reach setup and the ready table', () => {
      const setup = (game, seats) => forestAt('cloudforest/index.html?step=3&game=collect&seats=3', {
        screen: 'setup',
        elements: { '#set[data-page="2"]': painted, '#set': { dataset: { game, seats } } },
      });
      const ready = (engine, seats, gstate) => forestAt('cloudforest/index.html?game=collect&state=ready&seats=3', {
        elements: { '#table': { dataset: { engine, seats, gstate } } },
      });
      assert.equal(setup('collect', '3'), true);
      assert.equal(setup('collect', '4'), false);
      assert.equal(setup('ladder', '3'), false);
      assert.equal(ready('collect', '3', 'ready'), true);
      assert.equal(ready('collect', '2', 'ready'), false);
      assert.equal(ready('collect', '3', 'pick'), false);
      assert.equal(ready('ladder', '3', 'ready'), false);
    });

    it('N130 the selected seat acts and the requested pause cover stays distinct', () => {
      const table = (address, { gstate, seat, cover }) => forestAt('cloudforest/index.html' + address, { elements: {
        '#table': { dataset: { engine: 'last-card', gstate, cover } },
        '#table .seat.is-turn': { dataset: { p: seat } },
      } });
      assert.equal(table('?state=choose&turn=2', { gstate: 'choose', seat: '2' }), true);
      assert.equal(table('?state=choose&turn=2', { gstate: 'choose', seat: '1' }), false);
      assert.equal(table('?state=paused', { gstate: 'played', cover: 'paused' }), true);
      assert.equal(table('?state=paused', { gstate: 'played', cover: 'away' }), false);
    });

    it('N130 reaches a requested setup dialog only after the table script is ready', () => {
      const address = 'cloudforest/index.html?step=2&dialog=about';
      const elements = {
        '#about': painted, '#set[data-page="1"]': painted, '#set': { dataset: { game: 'last-card', seats: '2' } },
      };
      const setup = options => forestAt(address, { screen: 'setup', elements, ...options });
      assert.equal(setup({}), true);
      assert.equal(setup({ scripted: false }), false);
      assert.equal(setup({ opening: true }), false);
      assert.equal(setup({ elements: { ...elements, '#about': null } }), false);
      assert.equal(setup({ elements: { ...elements, '.family-notice[data-kind=error]:popover-open': painted } }), false);
    });

    it('N130 the plain and blocked-storage addresses show their own setup controls', () => {
      const elements = { '.g-open[data-game=last-card]': painted };
      const setup = (query, controls) => forestAt('cloudforest/index.html' + query, { screen: 'setup', elements: controls });
      assert.equal(setup('', elements), true);
      assert.equal(setup('?notice=1', elements), false);
      assert.equal(setup('?notice=unavailable', elements), false);
      assert.equal(setup('?notice=unavailable', { ...elements, '.family-notice:popover-open [data-label="notice.store"]': painted }), true);
      assert.equal(setup('?notice=tabs', elements), false);
      assert.equal(setup('?notice=tabs', { ...elements, '.family-notice:popover-open [data-label="notice.tabs"]': painted }), true);
      assert.equal(forestAt('cloudforest/index.html?notice=1',{screen:'play',elements: {
        '#table':{dataset:{engine:'last-card'}}, '.family-notice:popover-open [data-label="notice.lost"]':painted,
      }}), true);
      assert.equal(setup('?screen=setup&state=choose', elements), true);
    });

    it('N130 the Ladder choose review shows its real turn and its playing table', () => {
      const check = (turn,seat) => forestAt('cloudforest/index.html?game=ladder&state=choose&turn='+turn, { elements: {
        '#table': {dataset:{engine:'ladder',gstate:'choose'}}, '#table .seat.is-turn':{dataset:{p:seat}},
      } });
      assert.equal(check('2','2'),true);
      assert.equal(check('2','1'),false);
    });

    it('N130 a rules address needs its own game and visible rules', () => {
      const rules = extra => forestAt('cloudforest/rules-ladder.html', { elements: {
        main: { dataset: { engine: 'ladder' } }, 'main h1': { ...painted, textContent: 'Ladder' },
        'main .rules-page': painted, ...extra,
      } });
      assert.equal(rules({}), true);
      assert.equal(rules({ main: { dataset: { engine: 'collect' } } }), false);
      assert.equal(rules({ 'main h1': { ...painted, textContent: '' } }), false);
      assert.equal(rules({ 'main .rules-page': null }), false);
    });

    it('N130 a question needs a painted prompt and controls', () => {
      const prompt = '#question-window #question-heading';
      const controls = '#question-window :is(.question-actions button, .choices button, .letters li)';
      const question = extra => forestAt('cloudforest/index.html?game=collect&state=question', { elements: {
        [prompt]: { ...painted, textContent: 'Name the service' }, [controls]: painted,
        '#table': { dataset: { engine: 'collect', gstate: 'question' } }, ...extra,
      } });
      assert.equal(question({}), true);
      assert.equal(question({ [prompt]: { ...painted, textContent: '' } }), false);
      assert.equal(question({ [controls]: null }), false);
    });

    it('N130 a late Flash answer shows its verdict with zero points', () => {
      const reached = (points, state = 'late') => forestAt('cloudforest/index.html?game=flash&state=' + state, { elements: {
        '#table': { dataset: { engine: 'flash', gstate: state } },
        '#question-window #question-heading': { ...painted, textContent: 'The answer' },
        '#question-window :is(.question-actions button, .choices button, .letters li)': painted,
        '#question-window .effect': points === null ? null : { ...painted, textContent: points + ' points' },
      } });
      assert.equal(reached(0), true);
      assert.equal(reached(1), false);
      assert.equal(reached(null, 'question'), true);
    });
  });

  describe('Registered state of Cloud Sunset', () => {
    it('N128 requires the selected month in both the dial and visible date', () => {
      assert.equal(reachedSunset('2026-12-01'), true);
      assert.equal(reachedSunset('2026-12-02'), false);
      assert.equal(reachedSunset('2026-12-02', { dateText: '1 Dec 2026' }), false);
      assert.equal(reachedSunset('2026-12-01', { dateText: 'January 1, 1999' }), false);
      assert.equal(reachedSunset('2026-12-01', { slider: '31' }), false);
      assert.equal(reachedSunset('2026-12-01', { elements: { '.dial-date': { dateTime: '2026-12-01',
        textContent: '1 Dec 2026', checkVisibility: () => false } } }), false);
      assert.equal(reachedSunset('2026-12-02', { address: 'cloudsunset/index.html?at=2026-12-02', slider: '31' }), true);
    });

    it('N120 requires the alias to expand its canonical row', () => {
      const address = 'cloudsunset/index.html#alias', date = '2026-11-24', slider = '23';
      assert.equal(reachedSunset(date, { address, slider, expanded: 'canonical', hash: '#alias' }), true);
      assert.equal(reachedSunset(date, { address, slider, expanded: 'other', hash: '#alias' }), false);
      assert.equal(reachedSunset(date, { address, slider, expanded: 'canonical', alsoExpanded: true, hash: '#alias' }), false);
      assert.equal(reachedSunset(date, { address, slider, expanded: 'canonical', hash: '#other' }), false);
    });

    it('N128 verifies scripts, search, About, and the dial date at their own address', () => {
      assert.equal(reachedSunset('2026-12-01', { live: false }), false);
      assert.equal(reachedSunset('2026-12-01', { elements: { 'main h2': null } }), false);
      const date = '2026-11-24', slider = '23';
      const search = 'cloudsunset/index.html?q=glacier';
      const about = 'cloudsunset/index.html?dialog=about';
      assert.equal(reachedSunset(date, { address: search, slider, elements: { '#q': { value: 'glacier' } } }), true);
      assert.equal(reachedSunset(date, { address: search, slider, elements: { '#q': { value: 'zzzz' } } }), false);
      assert.equal(reachedSunset(date, { address: about, slider, elements: { '#about': { open: true } } }), true);
      assert.equal(reachedSunset(date, { address: about, slider, elements: { '#about': { open: false } } }), false);
      assert.equal(reachedSunset('2026-11-01', { address: 'cloudsunset/index.html?at=1900-01', slider: '0' }), true);
      assert.equal(reachedSunset('2026-11-01', { address: 'cloudsunset/index.html?at=1970-01-01', slider: '0' }), true);
      assert.equal(reachedSunset(date, { address: 'cloudsunset/index.html?at=invalid', slider }), true);
      assert.equal(reachedSunset(date, { address: 'cloudsunset/index.html?at=2026-11-31', slider }), true);
    });
  });

  describe('Registered state of System', () => {
    it('N124 refuses a design heading whose filled and quiet button examples were removed', () => {
      const address = 'system/index.html#b-button';
      const title = 'The design system';
      const heading = 'A button, quiet and filled';
      const expected = { title, heading, specimens: [['.btn:not(.btn-quiet)', 24], ['.btn-quiet', 24]] };
      const reached = (filled, quiet) => inDocument(readSystemState, {
        title, elements: {}, location: { pathname: '/build/system/index.html', search: '', hash: '#b-button' },
        ids: { 'b-button': {
          querySelector: selector => selector === ':is(h2, h3)' ? { ...painted, textContent: heading } : null,
          querySelectorAll: selector => Array.from({ length: {
            '.btn:not(.btn-quiet)': filled, '.btn-quiet': quiet,
          }[selector] ?? 0 }, () => painted),
        } },
      }, address, expected);
      assert.equal(reached(24, 24), true);
      assert.equal(reached(0, 0), false);
      assert.equal(reached(24, 0), false);
    });

    it('N124 a design section calls for a single visible example when no count is stated', () => {
      const address = 'system/index.html#who';
      const title = 'The design system';
      const reached = tables => inDocument(readSystemState, {
        title, elements: {}, location: { pathname: '/build/system/index.html', search: '', hash: '#who' },
        ids: { who: {
          querySelector: selector => selector === ':is(h2, h3)' ? { ...painted, textContent: 'Who has what' } : null,
          querySelectorAll: selector => selector === 'table' ? tables : [],
        } },
      }, address, { title, heading: 'Who has what', specimens: [['table']] });
      assert.equal(reached([painted]), true);
      assert.equal(reached([]), false);
      assert.equal(reached([{ checkVisibility: () => false }]), false);
      assert.equal(reached([painted, painted]), false);
      assert.equal(inDocument(readSystemState, {
        title, elements: {}, location: { pathname: '/build/system/index.html', search: '', hash: '#who' },
        ids: { who: { querySelector: () => ({ ...painted, textContent: 'Who has what' }) } },
      }, address, { title, heading: 'Who has what', specimens: [] }), false);
    });

    it('N125 rejects the same product fragment on the other System document', () => {
      assert.equal(systemSound(), true);
      assert.equal(systemSound({ path: SYSTEM_DESIGN }), false, 'The valid fragment on the other document must fail');
      assert.equal(systemSound({ title: 'The design system' }), false);
      assert.equal(systemSound({ actual: { hash: '#cloudsunset' } }), false);
      assert.equal(systemSound({ actual: { search: '?sound=off' } }), false);
    });

    it('N124 checks the specimen heading, count and available sound sample', () => {
      assert.equal(systemSound(), true);
      assert.equal(systemSound({ heading: 'Cloud Sunset' }), false);
      assert.equal(systemSound({ count: 0 }), false);
      assert.equal(systemSound({ marker: 'partial' }), false);
      assert.equal(systemSound({ hasSample: false }), false);
      assert.equal(systemSound({ levels: 0 }), false);
      assert.equal(systemSound({ paintedHeading: false }), false);
      assert.equal(systemSound({ level: '' }), false);
      assert.equal(systemSound({ level: 'Sound unavailable' }), false);
    });

    it('RR.06 R100 N124 a muted sound observation requires Sound unavailable', () => {
      assert.equal(systemSound({ mute: true, level: 'Sound unavailable' }), true);
      assert.equal(systemSound({ mute: true }), false);
    });
  });

  describe('Registered address discovery', () => {
    it('names both declarations of a repeated literal state while keeping the plain page and distinct states', context => {
      const root = mkdtempSync(join(tmpdir(), 'registered-addresses-'));
      context.after(() => rmSync(root, { recursive: true, force: true }));
      const app = join(root, 'src/apps', PRODUCT);
      mkdirSync(app, { recursive: true });
      const path = join(app, 'pages.json');
      const plain = { page: STORAGE, state: '', shows: 'Storage' };
      const search = { page: STORAGE, state: '?q=s3', shows: 'Search for S3' };
      const about = { page: STORAGE, state: '?dialog=about', shows: 'About this page' };
      const write = states => writeFileSync(path, JSON.stringify({ pages: { [STORAGE]: {} }, states }));
      write([plain, search, about]);
      assert.deepEqual(registeredAddresses(PRODUCT, root), [plain, search, about]);
      write([plain, search, about, { ...search, shows: 'Repeated search' }]);
      assert.throws(() => registeredAddresses(PRODUCT, root), /cloudsoup\/storage\/index\.html\?q=s3.*states\[1\].*states\[3\]/);
      write([]);
      assert.throws(() => registeredAddresses(PRODUCT, root), /cloudsoup: empty page registry/);
      writeFileSync(path, JSON.stringify({ pages: {}, states: [plain] }));
      assert.throws(() => registeredAddresses(PRODUCT, root), /cloudsoup: empty page registry/);
    });
  });
});
