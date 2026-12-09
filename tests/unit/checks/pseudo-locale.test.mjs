// Read Forest's displayed loader words against their sources and plant faults beside machine fields.
import { writeFixtureMap } from '../../lib/roots.mjs';
import assert from 'node:assert/strict';
import { cpSync, existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { after, describe, it } from 'node:test';
import { gzipSync } from 'node:zlib';
import { scanMarkup as inspectMarkup, validateRows } from '../../../scripts/check/pseudo-locale/scan.mjs';
import { scanPart } from '../../../scripts/check/pseudo-locale/parts.mjs';
import { withPseudoBuild } from '../../../scripts/check/pseudo-locale/build.mjs';
import { fixtureGit, makeTree, removeTrees, runCheck } from './tree.mjs';

function scanMarkup(options) {
  let result;
  assert.doesNotThrow(() => { result = inspectMarkup(options); });
  assert.ok(result, 'the markup scan returns its findings');
  return result;
}

function registeredPart(site, name, content, context) {
  let result;
  assert.doesNotThrow(() => {
    result = scanPart({ site, name, file: 'part.js', context,
      text: 'window.FamilyParts.register(' + JSON.stringify(name) + ',' + JSON.stringify(content) + ');' });
  });
  assert.ok(result, 'the part scan returns its findings');
  return result;
}

const forestPart = (name, content, context) => registeredPart('cloudforest', name, content, context);

function pseudoFixture({ site, html, files = {}, parts = {}, declared = Object.keys(parts), listed = [site], allowed = [], buildMarker }) {
  const app = 'src/apps/' + site;
  const registrations = Object.entries(parts).map(([name, content]) => [
    name + '.js', `window.FamilyParts.register(${JSON.stringify(name)}, ${JSON.stringify(content)});`,
  ]);
  const outputs = {
    'index.html': html,
    'parts/parts.json': JSON.stringify({ parts: registrations.map(([file]) => ({ name: file.slice(0, -'.js'.length), file })) }),
    ...Object.fromEntries(registrations.map(([file, source]) => ['parts/' + file, source])),
  };
  const build = { parts: { out: 'parts', files: declared.map(name => ({ name, source: app + '/' + name + '.js' })) } };
  return makeTree({
    'package.json': { version: '1.0.0' },
    'LICENSE': 'Code licence',
    'LICENSE-CONTENT': 'Content licence',
    'src/family/locales/notice.json': { title: 'Notice' },
    [app + '/locales/sample.json']: { title: 'Page' },
    [app + '/build.json']: declared.length ? build : {},
    ...Object.fromEntries(declared.map(name => [app + '/' + name + '.js', ''])),
    'scripts/check/pseudo-locale/sites.json': listed,
    'scripts/check/pseudo-locale/allowed.json': allowed,
    'scripts/build/build.mjs': `import { mkdirSync, writeFileSync } from 'node:fs';
      ${buildMarker ? `writeFileSync(${JSON.stringify(buildMarker)}, process.argv[2]);` : ''}
      mkdirSync('${app}/dist/parts', { recursive: true });
      for (const [file, content] of Object.entries(${JSON.stringify(outputs)})) {
        writeFileSync('${app}/dist/' + file, content);
      }`,
    ...files,
  });
}

describe('pseudo-locale check', () => {
  after(removeTrees);

  it('builds pseudo-marked words without relaxing the actual product weight check', () => {
    const site = 'cloudsoup';
    const app = `src/apps/${site}`;
    const budgetPath = 'scripts/check/weight/budgets.json';
    const budget = { default: 100, sites: {} };
    const word = 'Page '.repeat(60).trim();
    const page = `<h1>${word}</h1>`;
    const part = "window.FamilyParts.register('sample', 'Page');";
    const root = makeTree({
      'package.json': { version: '1.0.0' },
      LICENSE: 'Code licence', 'LICENSE-CONTENT': 'Content licence',
      'src/family/locales/site.json': { name: 'Cloud' },
      [`${app}/locales/site.json`]: { title: word },
      [`${app}/build.json`]: {
        styles: { out: `${site}/style.css`, layer: 'cloud', files: [`${app}/style.css`] },
        parts: { out: `${site}/parts`, files: [{ name: 'sample', source: `${app}/sample.js` }] },
      },
      [`${app}/style.css`]: 'h1 { color: blue; }',
      [`${app}/sample.js`]: part,
      [`${app}/dist/${site}/index.html`]: page,
      [`${app}/dist/${site}/parts/sample.js`]: part,
      [`${app}/build.mjs`]: `import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
        const title = JSON.parse(readFileSync('${app}/locales/site.json', 'utf8')).title;
        mkdirSync('${app}/dist/${site}', { recursive: true });
        writeFileSync('${app}/dist/${site}/index.html', '<h1>' + title + '</h1>');`,
    });
    cpSync(new URL('../../../scripts/', import.meta.url), join(root, 'scripts'), { recursive: true });
    writeFixtureMap(root);
    writeFileSync(join(root, budgetPath), JSON.stringify(budget));
    writeFileSync(join(root, 'scripts/check/weight/sites.json'), JSON.stringify([site]));
    const real = runCheck('weight', root, [site]);
    assert.equal(real.code, 1, real.lines.join('\n'));
    assert.match(real.lines.join('\n'), new RegExp(`index.html: its first load is ${Buffer.byteLength(page)} bytes without the fonts, over the budget of 100`));
    withPseudoBuild({ root, site }, ({ dist }) => {
      const html = readFileSync(join(dist, site, 'index.html'), 'utf8');
      assert.match(html, /⟦/);
      assert.ok(Buffer.byteLength(html) > budget.default);
      assert.equal(readFileSync(join(dist, site, 'parts/sample.js'), 'utf8'), part);
    });
    assert.deepEqual(JSON.parse(readFileSync(join(root, budgetPath), 'utf8')), budget);
    assert.equal(runCheck('weight', root, [site]).code, 1);
  });

  for (const [name, ignored, localeCount] of [['ignored', true, 3], ['unignored', false, 4]]) {
    it(`substitutes System's dependent locales only from the source population (${name} app)`, () => {
      const root = pseudoFixture({ site: 'system', html: '<h1>⟦Page⟧</h1>', files: {
        '.gitignore': ignored ? 'src/apps/local/\n' : '',
        'src/apps/soup/locales/sample.json': { title: 'Soup' },
        'src/apps/local/locales/sample.json': { title: 'Local' },
        'src/family/tokens/palettes.tokens.json': { items: [] },
      } });
      fixtureGit(root, 'init', '--quiet');
      const result = runCheck('pseudo-locale', root, ['system']);
      assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
      assert.match(result.last, new RegExp(`1 sites held, ${localeCount} locale files read, 1 pages read, 0 loader parts read, 1 texts read, 0 exceptions read, 0 findings in system$`));
    });
  }

  it('N159 rejects swapped packed choice IDs when their authored labels are identical', () => {
    const site = 'src/apps/cloudballoon';
    const part = 'parts/storage.js';
    const field = 'cloudballoon/groups/storage.json#questions[0]';
    const choices = [
      { id: 'storage-primary', text: 'Same label', is_right: true },
      { id: 'storage-secondary', text: 'Same label', is_right: false },
    ];
    const question = { id: 'storage-question', field, choices };
    const run = packedChoices => {
      const content = { id: 'storage', questions: [{ ...question, choices: packedChoices }] };
      const packed = gzipSync(JSON.stringify(content)).toString('base64');
      const root = pseudoFixture({
        site: 'cloudballoon', html: '<h1>⟦Page⟧</h1>', parts: { storage: packed },
        files: {
          [site + '/data/catalogue.json']: { labels: [], areas: ['storage'] },
          [site + '/data/about.json']: { assets: [] },
          [site + '/data/cards/services.json']: [],
          [site + '/data/areas/storage.json']: { name: 'Storage', field: 'cloudballoon/areas/storage.json#name', questions: [question] },
          [site + '/data/schemas/catalogue.schema.json']: { type: 'object' },
          [site + '/data/schemas/about.schema.json']: { type: 'object' },
          [site + '/data/schemas/cards.schema.json']: { type: 'array' },
          [site + '/data/schemas/area.schema.json']: { type: 'object' },
        },
      });
      return runCheck('pseudo-locale', root);
    };
    const swapped = choices.map((choice, index) => ({ ...choice, id: choices.at(-index - 1).id }));
    const planted = run(swapped);
    assert.equal(planted.code, 1, planted.stderr);
    assert.deepEqual(planted.lines.slice(0, -1), [
      `pseudo-locale: ${site}/dist/${part}#questions[0].choices[0].id:1: <#document> text "storage secondary"`,
      `pseudo-locale: ${site}/dist/${part}#questions[0].choices[1].id:1: <#document> text "storage primary"`,
    ]);
    assert.match(planted.last, /1 sites held, 2 locale files read, 1 pages read, 1 loader parts read, 6 texts read, 0 exceptions read, 2 findings$/);
    const lawful = run(choices);
    assert.equal(lawful.code, 0, lawful.lines.join('\n') || lawful.stderr);
    assert.match(lawful.last, /1 sites held, 2 locale files read, 1 pages read, 1 loader parts read, 6 texts read, 0 exceptions read, 0 findings$/);
  });

  it('rejects invalid held scopes and separator lists before starting a build', () => {
    const buildMarker = join(makeTree(), 'build-invoked');
    const common = { site: 'cloudsoup', html: '<h1>⟦Page⟧</h1>', buildMarker };
    for (const listed of [{}, ['cloudsunset'], ['cloudsoup', 'cloudsoup']]) {
      const result = runCheck('pseudo-locale', pseudoFixture({ ...common, listed }));
      assert.equal(result.code, 1, result.stderr);
      assert.equal(result.lines[0], 'pseudo-locale: sites.json must list distinct site names from src/apps/');
      assert.match(result.last, /0 sites held, 0 locale files read, 0 pages read, 0 loader parts read, 0 texts read, 0 exceptions read, 1 finding$/);
      assert.equal(existsSync(buildMarker), false, 'the build ran for an invalid held scope');
    }
    const invalid = runCheck('pseudo-locale', pseudoFixture({ ...common, allowed: [{ site: 'cloudsoup' }] }));
    assert.equal(invalid.code, 1, invalid.stderr);
    assert.equal(invalid.lines[0], 'pseudo-locale: allowed.json has an incomplete or invalid row');
    assert.match(invalid.last, /0 sites held, 0 locale files read/);
    assert.equal(existsSync(buildMarker), false, 'the build ran for an invalid separator list');

    const lawful = runCheck('pseudo-locale', pseudoFixture(common));
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.equal(readFileSync(buildMarker, 'utf8'), 'cloudsoup');
  });

  it('audits a real site in dry mode and refuses an empty dry scope', () => {
    const audited = runCheck('pseudo-locale', pseudoFixture({
      site: 'cloudsoup', html: '<h1>⟦Page⟧</h1>', listed: [],
    }), ['cloudsoup', '--dry']);
    assert.equal(audited.code, 0, audited.stderr);
    assert.match(audited.last, /1 sites audited, 2 locale files read, 1 pages read, 0 loader parts read, 1 texts read, 0 exceptions read, 0 findings in cloudsoup$/);

    const empty = runCheck('pseudo-locale', makeTree({
      'scripts/check/pseudo-locale/sites.json': [],
      'scripts/check/pseudo-locale/allowed.json': [],
    }), ['--dry']);
    assert.equal(empty.code, 1, empty.stderr);
    assert.equal(empty.lines[0], 'pseudo-locale: no sites to dry-run');
    assert.match(empty.last, /0 sites audited, 0 locale files read, 0 pages read, 0 loader parts read, 0 texts read, 0 exceptions read, 1 finding$/);
  });

  it('counts a held separator and refuses a stale exception or mismatched loader parts', () => {
    const common = { site: 'cloudsoup', html: '<h1>⟦Page⟧</h1><i>·</i>' };
    const allowed = [{ site: 'cloudsoup', file: 'index.html', element: 'i', target: 'text', mark: '·', why: 'A separator' }];
    const lawful = runCheck('pseudo-locale', pseudoFixture({ ...common, allowed }), ['cloudsoup']);
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.match(lawful.last, /1 sites held, 2 locale files read, 1 pages read, 0 loader parts read, 2 texts read, 1 exceptions read, 0 findings in cloudsoup$/);

    const stale = runCheck('pseudo-locale', pseudoFixture({ ...common, html: '<h1>⟦Page⟧</h1>', allowed }));
    assert.equal(stale.code, 1, stale.stderr);
    assert.equal(stale.lines[0], 'pseudo-locale: cloudsoup/index.html: unused separator exception for <i> text "·"');

    const mismatched = runCheck('pseudo-locale', pseudoFixture({
      ...common, allowed, declared: ['search-index'], parts: { wrong: '<p>⟦Page⟧</p>' },
    }));
    assert.equal(mismatched.code, 1, mismatched.stderr);
    assert.equal(mismatched.lines[0], 'pseudo-locale: cloudsoup: built loader list differs from build.json or is empty');
    assert.match(mismatched.last, /1 pages read, 0 loader parts read/);
  });

  it('reads Forest labels by card ID and counts a part with a checkpoint and no display text', () => {
    const id = 'storage/store#prompt';
    const root = pseudoFixture({
      site: 'cloudforest', html: '<h1>⟦Page⟧</h1>',
      parts: {
        'deck-storage': [{ id, choiceLabels: { store: 'Store' } }],
        'review-collect': { fields: { game: ['collect'] } },
      },
      files: {
        'src/apps/cloudforest/data/deck/pages.json': [{ id, service: { id: 'store', name: 'Store' },
          answer: { text: 'Store' }, wrong_choices: [] }],
        'src/apps/cloudforest/data/deck/cards.json': [{ id, choiceLabels: { store: 'Store' } }],
      },
    });
    const result = runCheck('pseudo-locale', root);
    assert.equal(result.code, 0, result.stderr || result.lines.join('\n'));
    assert.match(result.last, /1 sites held, 2 locale files read, 1 pages read, 2 loader parts read, 2 texts read, 0 exceptions read, 0 findings$/);
  });

  it('reads System editorial records and palette names through their own marks', () => {
    const root = pseudoFixture({
      site: 'system',
      html: '<p data-editorial="src/family/keys.json#sound">Sound setting</p>'
        + '<p data-editorial="example.json#description">Example text</p>'
        + '<p data-palette="cloudsoup/shadow">rebeccapurple</p>',
      files: {
        'src/family/storage-keys.json': { sound: 'Sound setting' },
        'src/apps/system/content/example.json': { description: 'Example text' },
        'src/family/tokens/palettes.tokens.json': { items: [
          { selector: '[data-product="cloudsoup"]', tokens: [{ name: '--shadow', '$value': 'rebeccapurple' }] },
        ] },
      },
    });
    const result = runCheck('pseudo-locale', root);
    assert.equal(result.code, 0, result.stderr || result.lines.join('\n'));
    assert.match(result.last, /1 sites held, 2 locale files read, 1 pages read, 0 loader parts read, 3 texts read, 0 exceptions read, 0 findings$/);
  });

  it('names the registration that supplies no loader part', () => {
    assert.throws(() => scanPart({ site: 'cloudsoup', name: 'search-index', text: '', file: 'part.js' }), {
      message: 'part.js: part search-index: its script registers nothing',
    });
  });

  it('checks each Forest answer index ID against the deck and does not count it as display text', () => {
    const first = 'storage/store#description';
    const second = 'storage/volume#description';
    const foreign = 'storage/queue#description';
    const pages = new Map([[first, {}], [second, {}]]);
    const scan = ids => forestPart('answer-index', gzipSync(JSON.stringify({ storage: ids })).toString('base64'), { forest: { pages } });
    assert.deepEqual(scan([first, second]), { findings: [], texts: 0, answerIds: 2 });
    assert.deepEqual(scan([first, foreign]), { findings: ['part.js: answer IDs differ from the Forest deck'], texts: 0, answerIds: 2 });
    assert.deepEqual(scan([first]), { findings: ['part.js: answer IDs differ from the Forest deck'], texts: 0, answerIds: 1 });
  });

  it('reads packed quiz group labels and service names from each of their own fields', () => {
    const content = {
      id: 'storage', areaName: { name: 'Storage', field: 'area' },
      groups: { bulk: { area: 'storage', name: 'Bulk', field: 'group' } }, questions: [],
      services: { volume: { name: 'Volume', field: 'service', reportName: 'Volume report', reportField: 'report' } },
    };
    const values = { area: 'Storage', group: 'Bulk', service: 'Volume', report: 'Volume report' };
    const scan = part => registeredPart('cloudballoon', 'storage', part, {
      resolve: key => ({ found: Object.hasOwn(values, key), value: values[key] }),
    });
    assert.deepEqual(scan(content), { findings: [], texts: 4, checkpointFields: 0 });
    const wrong = { ...content, groups: { bulk: { ...content.groups.bulk, name: 'Unexpected' } } };
    assert.deepEqual(scan(wrong), {
      findings: ['part.js#groups.bulk.name:1: <#document> text "Unexpected"'], texts: 4, checkpointFields: 0,
    });
    const volume = content.services.volume;
    assert.deepEqual(scan({ ...content, services: { volume: { ...volume, note: 'Volume report' } } }), {
      findings: ['part.js#services[volume].note:1: <#document> text "Volume report"'], texts: 5, checkpointFields: 0,
    });
  });

  it('refuses the prose of a packed question whose source reference identifies a different question', () => {
    const field = 'storage#questions[0]';
    const question = { id: 'second', ask: 'What is stored?', field };
    const result = registeredPart('cloudballoon', 'storage', { questions: [question] }, {
      resolve: ref => ({ found: ref === field, value: { ...question, id: 'first' } }),
    });
    assert.deepEqual(result, {
      findings: ['part.js#questions[0].id:1: <#document> text "second"',
        'part.js#questions[0].ask:1: <#document> text "What is stored"'],
      texts: 2, checkpointFields: 0,
    });
  });

  it('keeps search metadata out of the scan and reads the result heading from its reference', () => {
    const value = { areas: [{ id: 'storage', headingId: 'storage-services', name: { text: 'Storage', ref: 'area' },
      cards: [{ status: 'current', names: 'search alias', html: '<p>⟦Card⟧</p>' }] }] };
    const context = { resolve: key => ({ found: key === 'area', value: 'Storage' }) };
    assert.deepEqual(registeredPart('cloudsoup', 'search-index', value, context), {
      findings: [], texts: 2, checkpointFields: 0,
    });
    assert.deepEqual(registeredPart('cloudsoup', 'loaded-page', {
      areas: [{ headingId: 'storage', name: { text: 'Storage', ref: 'area' } }],
      questions: [{ area: 'compute' }], details: null, name: 'Storage', field: 'area',
    }, context), {
      findings: ['part.js#areas[0].headingId:1: <#document> text "storage"',
        'part.js#areas[0].name.text:1: <#document> text "Storage"', 'part.js#areas[0].name.ref:1: <#document> text "area"',
        'part.js#questions[0].area:1: <#document> text "compute"', 'part.js#name:1: <#document> text "Storage"',
        'part.js#field:1: <#document> text "area"'], texts: 6, checkpointFields: 0,
    });
    const decoy = { areas: [{ name: { text: 'Storage', ref: 'area', caption: 'Storage' } }, { name: { text: 'Storage' } }],
      footer: { text: 'Storage', ref: 'area' } };
    assert.deepEqual(registeredPart('cloudsoup', 'search-index', decoy, context), {
      findings: ['part.js#areas[0].name.caption:1: <#document> text "Storage"',
        'part.js#areas[1].name.text:1: <#document> text "Storage"',
        'part.js#footer.text:1: <#document> text "Storage"', 'part.js#footer.ref:1: <#document> text "area"'],
      texts: 5, checkpointFields: 0,
    });
  });

  it('requires each separator exception field and refuses a duplicate identity', () => {
    const row = { site: 'cloudsoup', file: 'index.html', element: 'i', target: 'text', mark: '·', why: 'A separator' };
    assert.doesNotThrow(() => validateRows([row], ['cloudsoup']));
    assert.throws(() => validateRows({}, ['cloudsoup']), /must list element-specific separator exceptions/);
    for (const invalid of [null, ...Object.keys(row).map(key => ({ ...row, [key]: undefined }))]) {
      assert.throws(() => validateRows([invalid], ['cloudsoup']), /incomplete or invalid row/);
    }
    assert.throws(() => validateRows([row, { ...row, why: 'Another reason' }], ['cloudsoup']), /allowed.json repeats/);
  });

  it('checks a split source once, keeps repeated text in scope and reads a social title independently', () => {
    const html = '<p data-field="label"><span>Volume</span> report Volume report</p>'
      + '<meta property="og:title" content="Unmarked title"><meta name="robots" content="Index">';
    const result = scanMarkup({ html, file: 'page', context: {
      resolve: name => ({ found: name === 'label', value: 'Volume report' }),
    } });
    assert.deepEqual(result, {
      findings: ['page:1: <p> text "Volume report"', 'page:1: <meta> content "Unmarked title"'],
      texts: 3,
    });
  });

  it('reads each occurrence when two source slots supply the same word', () => {
    const html = `<b data-label-fill='{"first":{"field":"word"},"second":{"field":"word"}}'>Echo Echo</b>`;
    const context = { resolve: ref => ({ found: ref === 'word', value: 'Echo' }) };
    assert.deepEqual(scanMarkup({ html, context, file: 'page' }), { findings: [], texts: 1 });
  });

  it('reserves a longer source before its overlapping short source and leaves the locale slot intact', () => {
    const html = `<b data-label-fill='{"short":{"field":"short"},"title":{"field":"title"},"suffix":{"label":"common.more"}}'>Object Store, Store ⟦More⟧</b>`;
    const values = { short: 'Store', title: 'Object Store' };
    const context = { resolve: ref => ({ found: Object.hasOwn(values, ref), value: values[ref] }) };
    assert.deepEqual(scanMarkup({ html, context, file: 'page' }), { findings: [], texts: 1 });
  });

  it('leaves editorial text in scope when its mark names a collection', () => {
    const html = '<b data-editorial="entries">Volume</b>';
    const context = { editorial: ref => ({ found: ref === 'entries', value: ['Volume'] }) };
    assert.deepEqual(scanMarkup({ html, context, file: 'page', site: 'system' }), {
      findings: ['page:1: <b> text "Volume"'], texts: 1,
    });
  });

  it('keeps unmarked text before a source and checks the title independently of a matching placeholder', () => {
    const html = '<b data-field="name">Keep Volume</b><input placeholder="Volume" title="Volume" data-field-placeholder="name">';
    const context = { resolve: ref => ({ found: ref === 'name', value: 'Volume' }) };
    assert.deepEqual(scanMarkup({ html, context, file: 'page' }), {
      findings: ['page:1: <b> text "Keep"', 'page:1: <input> title "Volume"'], texts: 3,
    });
  });

  it('reads service initials and unfolding letters through their respective records', () => {
    const html = '<b data-initial-field="service">V</b><i data-unfold-field="word" data-letter-index="1">B</i>';
    const resolve = ref => ref === 'service' ? { found: true, value: 'AWS Volume' }
      : { found: ref === 'word', value: { unfold: { words: [{ letter: 'A' }, { letter: 'B' }] } } };
    for (const site of ['cloudsoup', 'cloudsunset']) {
      assert.deepEqual(scanMarkup({ html, context: { resolve }, site, file: 'page' }), { findings: [], texts: 2 });
    }
    const punctuation = { resolve: () => ({ found: true, value: 'AWS (Volume)' }) };
    const initial = { html: '<b data-initial-field="service">V</b>', context: punctuation, file: 'page' };
    assert.deepEqual(scanMarkup({ ...initial, site: 'cloudsunset' }).findings, []);
    assert.deepEqual(scanMarkup({ ...initial, site: 'cloudsoup' }).findings, ['page:1: <b> text "V"']);
    assert.deepEqual(scanMarkup({
      html: '<i data-unfold-field="missing" data-letter-index="1">B</i>',
      context: { resolve }, file: 'page',
    }).findings, ['page:1: <i> text "B"']);
  });

  it('keeps code out of the text count and matches a separator exception by its full identity', () => {
    const row = { site: 'cloudsoup', file: 'page', element: 'i#mark.part', target: 'text', mark: '·', why: 'A separator' };
    const decoys = { site: 'cloudsunset', file: 'other', element: 'em', target: 'title', mark: '→' };
    const allowed = Object.entries(decoys).map(([key, value]) => ({ ...row, [key]: value })).concat(row);
    const used = new Set();
    const result = scanMarkup({
      html: '<script>let phrase = "Code";</script><i id="mark" class="part">·</i><b> · </b>',
      file: 'page', site: 'cloudsoup', allowed, used,
    });
    assert.deepEqual(result, { findings: ['page:1: <b> text "·"'], texts: 2 });
    assert.deepEqual([...used], [row]);
  });

  it('allows a quote in the source link’s accessible label only within its quote block', () => {
    const quote = '<q data-field="quote">Object storage</q>';
    const link = (tag, name) => `<${tag} class="${name}" aria-label="Object storage">⟦Source⟧</${tag}>`;
    const context = { resolve: ref => ({ found: ref === 'quote', value: 'Object storage' }) };
    const scan = (html, site = 'cloudsoup') => scanMarkup({ html, site, context, file: 'page' }).findings;
    assert.deepEqual(scan(`<div class="aws">${quote}  ${link('a', 'src')}</div>`), []);
    for (const [html, element] of [
      [`<div>${quote}${link('a', 'src')}</div>`, 'a.src'],
      [`<div class="aws">${quote}${link('a', 'other')}</div>`, 'a.other'],
      [`<div class="aws">${quote}${link('span', 'src')}</div>`, 'span.src'],
      [`<div class="aws">${quote}<wbr>${link('a', 'src')}</div>`, 'a.src'],
      [`<div class="aws">${quote}⟦Other⟧${link('a', 'src')}</div>`, 'a.src'],
    ]) assert.deepEqual(scan(html), [`page:1: <${element}> aria-label "Object storage"`]);
    assert.deepEqual(scan(`<div class="aws">${quote}${link('a', 'src')}</div>`, 'cloudsunset'),
      ['page:1: <a.src> aria-label "Object storage"']);
  });
});

describe('Cloud Forest pseudo-locale', () => {
  const pages = new Map([
    ['oak', { id: 'oak', prompt: { ask: 'Which tree?', clue: 'Acorns' }, answer: { text: 'Oak' },
      wrong_choices: [{ text: 'Birch' }], explanation: 'An oak tree', quote: { text: 'Oak wood' },
      service: { name: 'Amazon Grove', short_name: 'AWS Grove' } }],
    ['elm', { id: 'elm', answer: { text: 'Elm' }, service: { name: 'Forest' }, wrong_choices: [] }],
  ]);
  const labels = {first:'Oak',second:'Red oak',near:'Birch'};
  const cards = new Map([['oak',{choiceLabels:labels}]]);
  const forest = { cards, pages };

  it('counts cycle IDs as checkpoint fields and still finds a caption beside them',()=>{
    const fields={zones:[{deck:['place-2']}],cardQuestions:[{'place-2':'oak'}],
      lastCard:[{followCard:'place-3'}],owed:[{'2':[{reason:'king'}]}]};
    assert.deepEqual(forestPart('review-last-card',{fields}).findings,[]);
    fields.owed[0]['2'][0].caption='Unexpected caption';
    assert.ok(forestPart('review-last-card',{fields}).findings.some(line=>line.includes('Unexpected')));
  });

  it('compares each packed choice label with its authored ID', () => {
    const scan = label => forestPart('deck-grove', [{id:'oak',choiceLabels:{...labels,second:label}}], {forest});
    assert.deepEqual(scan('Red oak').findings,[]);
    assert.match(scan('Birch').findings.join('\n'),/choiceLabels\.second:1:.*Birch/);
  });

  it('reads deck display fields against the identified card, including each answer in order', () => {
    const page = { prompt: { ask: 'Which tree?', clue: 'Acorns' }, answer: 'Oak', wrong: ['Birch'],
      explanation: 'An oak tree', quote: 'Oak wood', service: 'Amazon Grove', shortService: 'Grove',
      sources: ['https://example.test'], soup: ['../grove/'] };
    const scan = changes => forestPart('deck-grove', [{ id: 'oak', topic: 'trees', page: { ...page, ...changes } }], { forest });
    assert.deepEqual(scan({}).findings, []);
    for (const [key, value] of Object.entries({ answer: 'Elm', wrong: ['Oak'], shortService: 'Forest',
      tile: '<span>Leak</span>', label: 'New' })) {
      const result = scan({ [key]: value });
      assert.equal(result.findings.length, 1, key);
      assert.ok(result.findings[0].includes('[0].page.' + key));
    }
  });

  it('reads unknown strings beside checkpoint metadata, even inside a saved question', () => {
    const result = forestPart('review-last-card', { fields: { stock: [['card-id']],
      question: [{ id: 'card-id', choices: ['answer'], caption: 'Read' }] } });
    assert.deepEqual(result.findings, ['part.js#fields.question[0].caption:1: <#document> text "Read"']);
    assert.equal(result.texts, 1);
  });

  it('FR.11 F027 reads Flash reservations as question IDs and still scans adjacent text', () => {
    const result = forestPart('review-flash', {fields:{flash:[{questions:['card-id'],caption:'Read'}]}});
    assert.deepEqual(result.findings,['part.js#fields.flash[0].caption:1: <#document> text "Read"']);
    assert.equal(result.checkpointFields,1);
  });

  it('compares a deck answer literally even when the replacement has no Latin words', () => {
    const part = id => forestPart('deck-grove', [{ id, page: { answer: '42' } }], { forest });
    for (const id of ['oak', 'missing-card']) {
      assert.match(part(id).findings.join('\n'), /\[0\]\.page\.answer:1:.*42/);
    }
  });



  it('accepts the runtime word template from its locale and detects a replacement slot', () => {
    const word = key => key === 'turn.owner' ? '{name}' : undefined;
    const scan = template => forestPart('table', { words: { 'turn.owner': { one: template } } }, { word });
    assert.deepEqual(scan('{name}').findings, []);
    assert.deepEqual(scan('{foreign}').findings, ['part.js#words.turn.owner.one:1: <#document> text "foreign"']);
  });

  it('reads words next to a drawing slot and flags a slot that the drawing never fills', () => {
    const result = forestPart('end', { drawings: { 'place-head': '<g>{{head}}Added{{unknown}}</g>' } });
    assert.deepEqual(result.findings, ['part.js#drawings.place-head:1: <g> text "Added unknown"']);
  });

  it('checks the placeholder against its own field and keeps adjacent text in scope', () => {
    const context = { resolve: ref => ({ found: ref === 'player', value: 'Robin' }) };
    const html = '<textarea placeholder="Robin" data-field-placeholder="player">Read</textarea>'
      + '<input placeholder="Wren" data-field-placeholder="player">';
    assert.deepEqual(scanMarkup({ html, file: 'page', context }).findings,
      ['page:1: <textarea> text "Read"', 'page:1: <input> placeholder "Wren"']);
  });

  it('follows field references inside nested locale fills and still finds an extra rank', () => {
    const context = { resolve: ref => ({ found: ref === 'ace', value: 'A' }) };
    const html = `<span data-label-fill='{"list":{"label":"ranks","fill":{"item":{"field":"ace"}}}}'>A K</span>`;
    assert.deepEqual(scanMarkup({ html, file: 'part', context }).findings, ['part:1: <span> text "K"']);
  });
});

describe('pseudo-locale address path', () => {
  const ADDRESS = 'https://docs.aws.amazon.com/efs/latest/ug/features.html';
  const ADDRESS_PATH = 'docs.aws.amazon.com/…/features.html';
  const FILE = 'cloudsoup/storage/index.html';
  const scan = html => scanMarkup({ html, file: FILE, site: 'cloudsoup', context: {} });
  const link = (text, attributes = ` href="${ADDRESS}#billing"`) => `<a data-address-path${attributes} aria-label="${ADDRESS_PATH} ⟦opens⟧">${text}</a>`;

  it('leaves the path of a link’s own address, as its text and in its accessible name, to the link that carries the mark', () => {
    const result = scan(link(`<span>docs.aws.amazon.com/<wbr>…/<wbr>features.html</span>`));
    assert.deepEqual(result.findings, []);
    assert.ok(result.texts > 0, 'the link’s texts were read');
  });

  it('finds a marked link whose text is not the path, and passes the right one beside it', () => {
    const result = scan(link(ADDRESS_PATH) + link('/efs/latest/ug/other.html'));
    assert.deepEqual(result.findings, [
      `${FILE}:1: <a> shows "/efs/latest/ug/other.html" for the abbreviated address of its href, which is "${ADDRESS_PATH}"`,
      `${FILE}:1: <a> text "efs latest ug other html"`,
    ]);
  });

  it('finds the mark on an element with no href', () => {
    const result = scan('<span data-address-path>⟦Words⟧</span>');
    assert.deepEqual(result.findings, [`${FILE}:1: <span> carries data-address-path on an element with no href`]);
  });

  it('finds the path of an address written with no mark, though a marked link beside it passes', () => {
    const result = scan(link(ADDRESS_PATH) + `<a href="${ADDRESS}">${ADDRESS_PATH}</a>`);
    assert.equal(result.findings.length, 1);
    assert.match(result.findings[0], /<a> text "docs aws amazon com features html"$/);
  });

  it('finds a word that stands beside the path in a marked link', () => {
    const result = scan(link(`${ADDRESS_PATH} AWS page`));
    assert.equal(result.findings.length, 2);
    assert.match(result.findings.join('\n'), /for the abbreviated address of its href/);
    assert.match(result.findings.join('\n'), /text "AWS page"/);
  });
});

it('compares a Forest web search route with the family value before scanning copy', () => {
  const route = 'search.webSearch.answer._rules.aloud.single.wrong';
  const context = { word: key => key === route ? 'aloudMissed' : undefined };
  assert.deepEqual(forestPart('table', { words: { [route]: { one: 'aloudMissed' } } }, context).findings, []);
  assert.match(forestPart('table', { words: { [route]: { one: '⟦aloudRight⟧' } } }, context).findings[0],
    /differs from the Forest source/);
});

it('builds the independent pseudo locale copy below the selected root scratch and removes it', () => {
  const marker = join(makeTree(), 'pseudo-build-root');
  const root = pseudoFixture({ site: 'cloudsoup', html: '<h1>⟦Page⟧</h1>', files: {
    'scripts/build/build.mjs': `import { mkdirSync, writeFileSync } from 'node:fs';
      writeFileSync(${JSON.stringify(marker)}, process.cwd());
      mkdirSync('src/apps/cloudsoup/dist', { recursive: true });
      writeFileSync('src/apps/cloudsoup/dist/index.html', '<h1>⟦Page⟧</h1>');`,
  } });
  const result = runCheck('pseudo-locale', root);
  assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
  const copy = readFileSync(marker, 'utf8');
  assert.equal(relative(realpathSync(root), copy).split(sep).slice(0, 2).join('/'), '.tmp/scratch');
  assert.equal(existsSync(copy), false);
});
