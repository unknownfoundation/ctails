// Unit tests of the pages check (scripts/check/pages.mjs), on made trees. Claims, from its header:
//   1. A registry whose states each name a described page and parameter, and every parameter used, ends green on
//      `N states read, N pages read, 0 findings`.
//   2. A tree with no registry ends red with the reason for each unit.
//   3. A state that uses a parameter its page does not describe, a parameter no state uses, a page with no state and a
//      state that does not say what it shows are findings.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { registeredAddresses } from '../../addresses/registered.mjs';
import { makeTree, runCheck, removeTrees } from './tree.mjs';

const PAGE = 'soup/index.html';
const SECOND_PAGE = 'soup/search/index.html';
const REGISTRY = 'src/apps/soup/pages.json';
const registry = (states, params = { q: 'a query' }) => ({ pages: { [PAGE]: { name: 'Home', is: 'the page', params } }, states });
const tree = (states = [{ page: PAGE, state: '?q=1', shows: 'a result' }], params) => makeTree({ 'src/apps/soup/pages.json': registry(states, params) });

describe('pages check', () => {
  after(removeTrees);

  it('ends green where the registry agrees with its states, naming the states and pages read', () => {
    const result = runCheck('pages', tree());
    assert.equal(result.code, 0);
    assert.equal(result.last, 'pages: 1 states read, 1 pages read, 0 findings');
  });

  it('ends red, naming a reason for each unit, where no pages.json holds a state or a page', () => {
    const result = runCheck('pages', makeTree({ 'src/apps/soup/pages.json': { pages: {}, states: [] } }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('pages: read no states: no pages.json holds a state'));
    assert.ok(result.lines.includes('pages: read no pages: no pages.json describes a page'));
  });

  it('reports malformed JSON at the registry path with a terminal count', () => {
    const result = runCheck('pages', makeTree({ [REGISTRY]: '{' }), ['soup']);
    assert.equal(result.code, 1);
    assert.ok(result.lines.some(line => line.startsWith(`pages: ${REGISTRY}: invalid JSON (`)), result.stderr);
    assert.equal(result.last, 'pages: 0 states read, 0 pages read, 3 findings in soup');
  });

  for (const [name, stateRow, problem] of [
    ['missing state', { page: PAGE }, 'state must be a string'],
    ['numeric state', { page: PAGE, state: 1 }, 'state must be a string'],
    ['missing page', { state: '' }, 'page must be a nonempty string'],
    ['null row', null, 'must be an object'],
  ]) {
    it(`reports a ${name} at its state index with a terminal count`, () => {
      const valid = { page: PAGE, state: '?q=1', shows: 'Results' };
      const run = rows => runCheck('pages', makeTree({ [REGISTRY]: registry(rows) }), ['soup']);
      const result = run([valid, stateRow]);
      assert.equal(result.code, 1, result.stderr);
      assert.deepEqual(result.lines, [
        `pages: ${REGISTRY}: states[1] ${problem}`,
        'pages: 2 states read, 1 pages read, 1 finding in soup',
      ]);
      const lawful = run([valid, { page: PAGE, state: '', shows: 'Home' }]);
      assert.equal(lawful.code, 0, lawful.stderr);
      assert.equal(lawful.last, 'pages: 2 states read, 1 pages read, 0 findings in soup');
    });
  }

  for (const [listing, problem, counts] of [
    [null, 'must be an object', '0 states read, 0 pages read, 3 findings'],
    [{ pages: {}, states: {} }, 'states must be an array', '0 states read, 0 pages read, 3 findings'],
    [{ pages: [], states: [] }, 'pages must be an object', '0 states read, 0 pages read, 3 findings'],
    [registry([{ page: PAGE, state: '', shows: 'Home' }], []), `pages["${PAGE}"].params must be an object`, '1 states read, 1 pages read, 1 finding'],
  ]) {
    it(`reports that ${problem}`, () => {
      const result = runCheck('pages', makeTree({ [REGISTRY]: JSON.stringify(listing) }));
      assert.equal(result.code, 1, result.stderr);
      assert.ok(result.lines.includes(`pages: ${REGISTRY}: ${problem}`));
      assert.equal(result.last, `pages: ${counts}`);
    });
  }

  it('finds a state that uses a parameter its page does not describe', () => {
    const result = runCheck('pages', tree([{ page: PAGE, state: '?q=1&z=2', shows: 'a result' }]));
    assert.ok(result.lines.includes('pages: src/apps/soup/pages.json: the state "?q=1&z=2" uses "z", which the page does not describe'));
  });

  it('finds a parameter no state uses', () => {
    const result = runCheck('pages', tree([{ page: PAGE, state: '', shows: 'the page' }]));
    assert.ok(result.lines.includes(`pages: src/apps/soup/pages.json: the page ${PAGE} describes "q", and none of its states uses it`));
  });

  it('finds a state that does not say what it shows', () => {
    const result = runCheck('pages', tree([{ page: PAGE, state: '?q=1' }]));
    assert.ok(result.lines.includes('pages: src/apps/soup/pages.json: the state "?q=1" does not say what it shows'));
  });

  it('names the app with no page registry', () => {
    const result = runCheck('pages', makeTree({ [REGISTRY]: registry([{ page: PAGE, state: '?q=1', shows: 'Results' }]),
      'src/apps/sunset/.keep': '' }));
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      'pages: src/apps/sunset: no registry of pages (pages.json)',
      'pages: 1 states read, 1 pages read, 1 finding',
    ]);
  });

  it('names the state whose page is absent from the registry', () => {
    const result = runCheck('pages', tree([
      { page: PAGE, state: '?q=1', shows: 'Results' },
      { page: 'soup/absent.html', state: '', shows: 'Another page' },
    ]));
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      `pages: ${REGISTRY}: a state on a page the registry does not describe: soup/absent.html`,
      'pages: 2 states read, 1 pages read, 1 finding',
    ]);
  });

  it('names the page for which the registry declares no state', () => {
    const listing = registry([{ page: PAGE, state: '?q=1', shows: 'Results' }]);
    listing.pages[SECOND_PAGE] = {};
    const result = runCheck('pages', makeTree({ [REGISTRY]: listing }));
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      `pages: ${REGISTRY}: the page ${SECOND_PAGE} has no state`,
      'pages: 1 states read, 2 pages read, 1 finding',
    ]);
  });

  it('N157 refuses a literal duplicate and identifies both state declarations', () => {
    const first = { page: PAGE, state: '?q=1#result', shows: 'First result' };
    const otherStates = [
      { page: PAGE, state: '?q=2#result', shows: 'Another query' },
      { page: PAGE, state: '?q=1#other', shows: 'Another fragment' },
      { ...first, page: SECOND_PAGE },
    ];
    const listing = registry([first, ...otherStates]);
    listing.pages[SECOND_PAGE] = listing.pages[PAGE];
    const registryTree = states => makeTree({ 'src/apps/soup/pages.json': { ...listing, states } });
    const planted = registryTree([...listing.states, { ...first, shows: 'A second declaration' }]);
    const result = runCheck('pages', planted);
    assert.equal(result.code, 1);
    assert.deepEqual(result.lines, [
      `pages: src/apps/soup/pages.json: ${PAGE}?q=1#result declared in states[0] and states[4]`,
      'pages: 5 states read, 2 pages read, 1 finding',
    ]);
    assert.throws(() => registeredAddresses('soup', planted), {
      message: `soup: ${PAGE}?q=1#result declared in states[0] and states[4]`,
    });

    const restored = registryTree(listing.states);
    const lawful = runCheck('pages', restored);
    assert.equal(lawful.code, 0);
    assert.equal(lawful.last, 'pages: 4 states read, 2 pages read, 0 findings');
    assert.deepEqual(registeredAddresses('soup', restored), [
      { page: PAGE, state: '' },
      { page: SECOND_PAGE, state: '' },
      ...listing.states,
    ]);
  });

  it('N169 counts a query parameter only on the page whose state uses it', () => {
    const listing = registry([
      { page: PAGE, state: '?q=1', shows: 'A result' },
      { page: SECOND_PAGE, state: '#q', shows: 'The search page' },
    ]);
    listing.pages[SECOND_PAGE] = listing.pages[PAGE];
    const run = states => runCheck('pages', makeTree({
      'src/apps/soup/pages.json': { ...listing, states },
    }));
    const result = run(listing.states);
    assert.equal(result.code, 1);
    assert.deepEqual(result.lines, [
      `pages: src/apps/soup/pages.json: the page ${SECOND_PAGE} describes "q", and none of its states uses it`,
      'pages: 2 states read, 2 pages read, 1 finding',
    ]);
    const lawful = run([...listing.states, { page: SECOND_PAGE, state: '?q=1#q', shows: 'A search result' }]);
    assert.equal(lawful.code, 0);
    assert.equal(lawful.last, 'pages: 3 states read, 2 pages read, 0 findings');
  });
});

it('refuses an empty page registry even when a sibling has pages and states', () => {
  const result = runCheck('pages', makeTree({
    [REGISTRY]: registry([{ page: PAGE, state: '?q=1', shows: 'Results' }]),
    'src/apps/sunset/pages.json': { pages: {}, states: [] },
  }));
  assert.equal(result.code, 1, result.lines.join('\n'));
  assert.ok(result.lines.includes('pages: src/apps/sunset/pages.json: registry has no pages'));
  assert.ok(result.lines.includes('pages: src/apps/sunset/pages.json: registry has no states'));
});
