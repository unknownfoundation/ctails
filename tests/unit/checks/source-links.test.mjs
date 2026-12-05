// The same link rules hold for a built page and the markup a script writes.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { escapeHtml } from '../../../scripts/build/escape.mjs';
import { familyWord } from '../../../scripts/build/words.mjs';
import { parse } from '../../../scripts/check/html.mjs';
import { anchorsIn, findLinkFaults } from '../../../scripts/check/source-links/judge.mjs';
import { sourceList } from '../../../src/apps/cloudsoup/components/source-list/source-list.mjs';
import { renderWebSearch } from '../../../src/family/components/source-links/web-search-link.mjs';
import { renderSectionSources } from '../../../src/family/components/source-links/source-links.mjs';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const PAGE = 'src/apps/cloudballoon/dist/cloudballoon/index.html';
const SCRIPT = 'src/apps/cloudballoon/dist/cloudballoon/page.js';
const EXCEPTIONS = 'scripts/check/source-links/allowed.json';
const aws = 'https://docs.aws.amazon.com/storage/';
const away = '../cloudsoup/storage/index.html';
const safe = 'target="_blank" rel="noopener"';
const marked = (address, name) => renderSectionSources({ pages: [{ address, name }],
  word: () => '(opens a new tab)', escape: escapeHtml });
const approved = marked(aws, 'Storage guide');
const run = (files, allowed = []) => runCheck('source-links/source-links', makeTree({ [EXCEPTIONS]: allowed, ...files }));

describe('source links check', () => {
  after(removeTrees);

  const faults = [
    ['a family class outside the bar', `<a class="fam-item" href="${away}">Cloud Soup</a>`, 'leaves its product without a new tab'],
    ['a protocol-relative outside link in the same tab', '<a href="//example.org/guide">Guide</a>', 'leaves its product without a new tab'],
    ['an absolute link in the same tab', '<a href="https://example.org/guide">Guide</a>', 'leaves its product without a new tab'],
    ['a raw address among nested link text', `<a href="${aws}" ${safe}><span>${aws}</span></a>`, 'shows a raw address'],
    ['an address displayed without its scheme', `<a href="${aws}" ${safe}>docs.aws.amazon.com/storage/</a>`, 'shows a raw address'],
    ['an AWS link outside the family component', `<a href="${aws}" ${safe}>Storage guide</a>`, 'AWS link must use the family source component'],
  ];

  it('OW.20 keeps sibling product home links in the family bar in the same tab', () => {
    const markup = (href, attributes = '') =>
      `<nav class="fam"><ul><li><a class="fam-item" href="${href}" ${attributes}>Cloud Soup</a></li></ul></nav>`;
    const good = run({ [PAGE]: markup('../cloudsoup/index.html') });
    assert.equal(good.code, 0, good.lines.join('\n'));
    const newTab = run({ [PAGE]: markup('../cloudsoup/index.html', safe) });
    assert.equal(newTab.code, 1, newTab.lines.join('\n'));
    assert.ok(newTab.lines.some(line => line.includes('family bar product link must stay in the same tab')));
    const deepLink = run({ [PAGE]: markup(away) });
    assert.equal(deepLink.code, 1, deepLink.lines.join('\n'));
    assert.ok(deepLink.lines.some(line => line.includes('leaves its product without a new tab')));
  });
  for (const [name, anchor, message] of faults) {
    it(`finds ${name} in built markup and script-written markup with their lines`, () => {
      const built = run({ [PAGE]: '<main>\n' + anchor + '</main>' });
      const script = run({ [PAGE]: approved, [SCRIPT]: 'void 0;\nnode.innerHTML = `' + anchor + '`;\n' });
      for (const [result, file] of [[built, PAGE], [script, SCRIPT]]) {
        assert.equal(result.code, 1, result.stderr);
        assert.ok(result.lines.some(line => line.includes(file + ':2:') && line.includes(message)), result.lines.join('\n'));
      }
    });
  }

  it('SM.03 D04 L4 accepts a numbered source row with the family glyph and rejects a broken row', () => {
    const markup = sourceList([aws], 'example');
    const [anchor] = anchorsIn(parse(markup));
    const input = { site: 'cloudsoup', page: 'cloudsoup/index.html', path: 'index.html', kind: 'page' };
    assert.deepEqual(findLinkFaults({ ...input, anchor }), []);
    const invalidRows = [markup.replace(' data-address-path="full"', ''), markup.replace('>storage/', '>wrong/'),
      markup.replace('<ol role=', '<ul role=').replace('</ol>', '</ul>'), markup.replace(' rel="noopener"', ''),
      markup.replace(/<path.*?<[/]svg>/, '</svg>')];
    for (const invalid of invalidRows) {
      assert.notEqual(invalid, markup);
      const [anchor] = anchorsIn(parse(invalid));
      assert.ok(findLinkFaults({ ...input, anchor }).some(fault => fault.rule === 'aws-component'));
    }
    assert.ok(findLinkFaults({ ...input, site: 'cloudballoon', anchor }).some(fault => fault.rule === 'aws-component'));
  });

  it('F5 L4 rejects a genuine numbered-source glyph moved into the address text', () => {
    const markup = sourceList(['https://docs.aws.amazon.com/example/latest/guide/guide.html'], 'example');
    const glyph = markup.match(/<svg\b.*?<\/svg>/)?.[0];
    assert.ok(glyph);
    const moved = markup.replace(glyph, '').replace(/(class="source-address"[^>]*>[^<]*)/, '$1' + glyph);
    const [anchor] = anchorsIn(parse(moved));
    const input = { site: 'cloudsoup', page: 'cloudsoup/index.html', path: 'index.html', kind: 'page' };
    assert.deepEqual(findLinkFaults({ ...input, anchor }).map(fault => fault.rule), ['aws-component']);
  });

  it('treats Search the web as an outside link and still refuses an AWS anchor carrying its role', () => {
    const link = renderWebSearch({ subject: { type: 'section', kind: 'access', service: 'Amazon EFS', subHeading: 'Access' },
      word: familyWord, escape: escapeHtml });
    const input = { site: 'cloudsoup', page: 'cloudsoup/index.html', path: 'index.html', kind: 'page' };
    const faults = html => findLinkFaults({ ...input, anchor: anchorsIn(parse(html))[0] }).map(fault => fault.rule);
    assert.deepEqual(faults(link), []);
    assert.deepEqual(faults(link.replace(/ rel="[^"]*"/, '')), ['unsafe-relation']);
    assert.deepEqual(faults(link.replace(/href="[^"]+"/, 'href="' + aws + '"')), ['aws-component']);
  });

  it('reads template and concatenated attributes and the anchor API used by scripts', () => {
    const runtime = [
      'node.innerHTML = `<a href="${"../cloudsoup/index.html"}">Soup</a>`;',
      "node.innerHTML = '<a href=\"' + '../cloudsoup/index.html' + '\">Soup</a>';",
      "const anchor = document.createElement('a'); anchor.href = '../cloudsoup/index.html'; node.append(anchor);",
      "const labelled = document.createElement('a'); labelled.setAttribute('href', '../cloudsoup/index.html'); node.append(labelled);",
      "node.innerHTML = `<a href=\"${url}\" target=\"_blank\">${url}</a>`;",
    ].join('\n');
    const result = run({ [PAGE]: approved, [SCRIPT]: runtime });
    assert.equal(result.code, 1, result.stderr);
    for (const line of [1, 2, 3, 4]) assert.ok(result.lines.some(text => text.includes(`${SCRIPT}:${line}:`) && text.includes('without a new tab')), result.lines.join('\n'));
    assert.ok(result.lines.some(text => text.includes(`${SCRIPT}:5:`) && text.includes('shows a raw address')));
  });

  it('finds an AWS destination stored in a script constant and assigned to a runtime anchor', () => {
    const script = `const destination = '${aws}';\nconst next = playElement('a', '', 'Guide'); next.href = destination; next.target = '_blank';`;
    const result = run({ [PAGE]: approved, [SCRIPT]: script });
    assert.equal(result.code, 1, result.stderr);
    assert.ok(result.lines.some(line => line.includes(SCRIPT + ':2: AWS link must use')));
  });

  it('accepts source links, in-product pages, hashes and comment lookalikes', () => {
    const result = run({
      [PAGE]: approved + marked('https://aws.amazon.com/product/', 'Product guide') +
        '<a href="index.html">Cloud Balloon</a><a href="#answer">Answer</a><!-- <a href="https://example.org/">x</a> -->',
      [SCRIPT]: '// node.innerHTML = `<a href="https://example.org/">outside</a>`;\n' +
        "node.innerHTML = '<a href=\"../cloudsoup/index.html\" target=\"_blank\" rel=\"noopener\">Cloud Soup</a>';",
    });
    assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
    assert.match(result.last, /0 findings$/);
  });

  it('rejects a false component marker and keeps an exception in its own output kind', () => {
    const fake = `<a class="source-link" href="${aws}" ${safe}>Storage guide</a>`;
    const allowed = [[PAGE, 'page', 'aws-component', 1]];
    const result = run({ [PAGE]: fake, [SCRIPT]: 'node.innerHTML = `' + fake + '`;' }, allowed);
    assert.equal(result.code, 1, result.stderr);
    assert.ok(result.lines.some(line => line.includes(SCRIPT + ':1: AWS link must use')));
    assert.ok(result.lines.every(line => !line.includes(PAGE + ':1:')));
  });

  for (const [name, anchor, diagnostic] of [
    ['an unrelated glyph', approved.replace(/<path.*?<\/svg>/, '<circle cx="2" cy="2" r="1"/></svg>'), 'AWS link must use'],
    ['a name without the new-tab notice', approved.replace(/aria-label="[^"]+"/, 'aria-label="Storage guide"'), 'AWS link must use'],
    ['an icon with no sibling-product name', '<a href="../cloudsoup/index.html" target="_blank" rel="noopener"><svg></svg></a>', 'needs a destination name'],
    ['a family chip missing the safe relation', marked(away, 'Storage').replace(' rel="noopener"', ''), 'needs the family source component'],
  ]) {
    it('rejects ' + name + ' in pages and script markup', () => {
      for (const [file, files] of [[PAGE, { [PAGE]: anchor }], [SCRIPT, { [PAGE]: approved, [SCRIPT]: 'node.innerHTML = `' + anchor + '`;' }]]) {
        const result = run(files);
        assert.equal(result.code, 1, result.last);
        assert.ok(result.lines.some(line => line.includes(file + ':1:') && line.includes(diagnostic)), result.lines.join('\n'));
      }
    });
  }

  it('holds a known answer producer to an observed shared renderer call even for a copied chip', () => {
    const [anchor] = anchorsIn(parse(approved));
    const input = { site: 'cloudballoon', page: 'cloudballoon/index.html', path: SCRIPT, kind: 'producer' };
    assert.ok(findLinkFaults({ ...input, anchor }).some(fault => fault.rule === 'aws-component'));
    assert.deepEqual(findLinkFaults({ ...input, anchor: { ...anchor, madeByFamily: true } }), []);
  });

  it('resolves a nested script link against the document that writes it', () => {
    const script = 'src/apps/cloudballoon/dist/cloudballoon/parts/paint.js';
    const result = run({ [PAGE]: approved + '<script src="parts/paint.js"></script>',
      [script]: 'node.innerHTML = `<a href="../cloudsoup/index.html">Soup</a>`;' });
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes(script + ':1: leaves its product')));
  });

  it('reports the write line when Object.assign sets an external destination', () => {
    const script = ["const link = document.createElement('a');",
      "Object.assign(link, {href: 'https://example.org/guide', textContent: 'Guide'});"].join('\n');
    const result = run({ [PAGE]: approved, [SCRIPT]: script });
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes(SCRIPT + ':2: leaves its product')));
  });

  it('refuses an unresolved destination in a hand-written _blank anchor', () => {
    const result = run({ [PAGE]: approved, [SCRIPT]: 'node.innerHTML = `<a href="${guide.address}" target="_blank">Guide</a>`;' });
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes(SCRIPT + ':1:') && line.includes('unresolved')));
  });

  it('checks the selected assembly even when the app build is clean', () => {
    const root = makeTree({ [EXCEPTIONS]: [], 'src/apps/cloudballoon/build.json': {},
      [PAGE]: approved, 'assembly/cloudballoon/index.html': '<a href="https://example.org/">Guide</a>' });
    const result = runCheck('links', root, ['cloudballoon', '--assembled=' + join(root, 'assembly')]);
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes('assembly/cloudballoon/index.html:1: leaves its product')));
  });

  it('reads script-written anchors beside a declared loader registration', () => {
    const script = 'src/apps/cloudsoup/dist/cloudsoup/parts/search-index.js';
    const result = run({ 'src/apps/cloudsoup/build.json': { parts: { out: 'cloudsoup/parts', files: [{ name: 'search-index' }] } },
      'src/apps/cloudsoup/dist/cloudsoup/index.html': approved,
      [script]: 'window.FamilyParts.register("search-index",{"areas":[],"uncovered":[{"html":"<p>Item</p>"}]});\n' +
        'if (typeof document !== "undefined") document.body.innerHTML = `<a href="https://example.org/">Guide</a>`;' });
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes(script + ':2: leaves its product')));
  });

  it('refuses a fresh exception even if a matching violation is present', () => {
    const result = run({ [PAGE]: approved, [PAGE.replace('index.html', 'other.html')]: '<a class="fresh" href="https://example.org/">Guide</a>' },
      [[PAGE.replace('index.html', 'other.html'), 'page', 'new-tab', 1]]);
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes('exceeds the accepted exception count')));
    assert.ok(result.lines.some(line => line.includes('other.html:1: leaves its product')));
  });

  it('holds the exact count for a specific file and refuses any growth in the accepted set', async () => {
    const { reconcileExceptions } = await import('../../../scripts/check/source-links/exceptions.mjs');
    const first = { path: PAGE, kind: 'page', rule: 'new-tab', site: 'cloudballoon', line: 2, address: away, message: 'leaves its product' };
    const second = { ...first, line: 3 };
    const other = { ...first, path: PAGE.replace('index.html', 'other.html') };
    const row = [PAGE, 'page', 'new-tab', 1];
    const inspect = (problems, allowed) => reconcileExceptions({ problems, allowed, accepted: [row], sites: ['cloudballoon'] }).findings;
    assert.deepEqual(inspect([first], [row]), []);
    assert.match(inspect([first, second], [row]).join('\n'), /index\.html:3:.*leaves its product/);
    assert.match(inspect([first, other], [row]).join('\n'), /other\.html:2:/);
    assert.match(inspect([], [row]).join('\n'), /unused exception/);
    assert.match(inspect([first, second], [[PAGE, 'page', 'new-tab', 2]]).join('\n'), /accepted/);
    assert.deepEqual(inspect([], []), []);
  });

  it('resolves literal link-attribute constants in script markup', () => {
    const script = "const target = ' target=\"_blank\" rel=\"noopener\"';\n" +
      "detail.innerHTML = '<a href=\"' + '../cloudsoup/index.html' + '\"' + target + '>Soup</a>';";
    const result = run({ [PAGE]: approved, [SCRIPT]: script });
    assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
  });

  it('runs the source law in the default links check on a product build', () => {
    const root = makeTree({ [EXCEPTIONS]: [], 'src/apps/cloudballoon/build.json': {},
      [PAGE]: '<a href="index.html">Balloon</a><a href="https://example.org/">Guide</a>' });
    const result = runCheck('links', root);
    assert.equal(result.code, 1, result.stderr);
    assert.ok(result.lines.some(line => line.includes(PAGE + ':1: leaves its product without a new tab')));
  });

  it('fails if an exception is stale or if no built markup was read', () => {
    const stale = run({ [PAGE]: approved }, [[PAGE, 'page', 'aws-component', 1]]);
    assert.equal(stale.code, 1, stale.stderr);
    assert.ok(stale.lines.some(line => line.includes('unused exception')));
    const empty = run({ [SCRIPT]: '' });
    assert.equal(empty.code, 1, empty.stderr);
    assert.ok(empty.lines.some(line => line.includes('read no built pages')));
  });
});
