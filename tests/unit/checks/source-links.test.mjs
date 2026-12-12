// The same link rules hold for a built page and the markup a script writes.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { escapeHtml } from '../../../src/shared/lib/escape.mjs';
import { crossProductWord } from '../../../scripts/build/words.mjs';
import { parse } from '../../../scripts/check/html.mjs';
import { anchorsIn, findLinkFaults } from '../../../scripts/check/source-links/judge.mjs';
import { renderSourceList as sourceList } from '../../../src/cloudsoup/views/reference/source-list.mjs';
import { renderWebSearch } from '../../../src/shared/views/sources/web-search-link.mjs';
import { renderSectionSources } from '../../../src/shared/views/sources/source-links.mjs';
import { browserBundle } from '../../../scripts/build/browser-bundle.mjs';
import { withoutCrossProductSource } from '../../../scripts/check/source-links/producers.mjs';
import { readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { emittedRendererGroups } from "../../../scripts/check/source-links/emitted-renderers.mjs";
import { ROOT, copySourceFolder } from '../../lib/roots.mjs';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const PAGE = 'dist/cloudballoon/index.html';
const SCRIPT = 'dist/cloudballoon/page.js';
const EXCEPTIONS = 'scripts/check/source-links/allowed.json';
const aws = 'https://docs.aws.amazon.com/storage/';
const away = '../cloudsoup/storage/index.html';
const safe = 'target="_blank" rel="noopener"';
const marked = (address, name) => renderSectionSources({ pages: [{ address, name }],
  word: () => '(opens a new tab)', escape: escapeHtml });
const approved = marked(aws, 'Storage guide');
const run = (files, allowed = []) => runCheck('source-links/source-links', makeTree({ [EXCEPTIONS]: allowed, ...files }));

it('the bundled family renderer is exempt only while its actual declaration agrees', () => {
  const {text} = browserBundle(ROOT,{contents:'import { renderSourceLinks } from "./src/shared/views/sources/source-links.mjs"; window.paint = renderSourceLinks;',output:'proof.js'});
  assert.match(text,/target="_blank"/);
  assert.doesNotMatch(withoutCrossProductSource(text),/target="_blank"/);
  const changed=text.replace('target="_blank"','target="_self"');
  assert.match(withoutCrossProductSource(changed),/target="_self"/);
});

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
      word: crossProductWord, escape: escapeHtml });
    const input = { site: 'cloudsoup', page: 'cloudsoup/index.html', path: 'index.html', kind: 'page' };
    const faults = html => findLinkFaults({ ...input, anchor: anchorsIn(parse(html))[0] }).map(fault => fault.rule);
    assert.deepEqual(faults(link), []);
    assert.deepEqual(faults(link.replace(/ rel="[^"]*"/, '')), ['unsafe-relation']);
    assert.deepEqual(faults(link.replace(/href="[^"]+"/, 'href="' + aws + '"')), ['aws-component']);
  });

  it('reads template and concatenated attributes and the anchor API used by scripts', () => {
    const runtime = [
      `node.innerHTML = \`<a href="\${"../cloudsoup/index.html"}">Soup</a>\`;`,
      "node.innerHTML = '<a href=\"' + '../cloudsoup/index.html' + '\">Soup</a>';",
      "const anchor = document.createElement('a'); anchor.href = '../cloudsoup/index.html'; node.append(anchor);",
      "const labelled = document.createElement('a'); labelled.setAttribute('href', '../cloudsoup/index.html'); node.append(labelled);",
      `node.innerHTML = \`<a href="\${url}" target="_blank">\${url}</a>\`;`,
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
    const allowed = [[PAGE, 'page', 'aws-component', PAGE, 1, aws]];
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
    assert.deepEqual(findLinkFaults({ ...input, anchor: { ...anchor, madeByGroup: true } }), []);
  });

  it('resolves a nested script link against the document that writes it', () => {
    const script = 'dist/cloudballoon/parts/paint.js';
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
    const result = run({ [PAGE]: approved, [SCRIPT]: `node.innerHTML = \`<a href="\${guide.address}" target="_blank">Guide</a>\`;` });
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes(SCRIPT + ':1:') && line.includes('unresolved')));
  });

  it('checks the selected assembly even when the app build is clean', () => {
    const root = makeTree({ [EXCEPTIONS]: [], 'src/cloudballoon/build.json': {},
      [PAGE]: approved, 'assembly/cloudballoon/index.html': '<a href="https://example.org/">Guide</a>' });
    const result = runCheck('links', root, ['cloudballoon', '--assembled=' + join(root, 'assembly')]);
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes('assembly/cloudballoon/index.html:1: leaves its product')));
  });

  it('uses one canonical waiver in both builds and refuses a moved occurrence', () => {
    const assembledPage = 'assembly/cloudballoon/index.html';
    const address = 'https://example.org/guide';
    const row = [PAGE, 'page', 'new-tab', PAGE, 2, address];
    const page = offset => '<a href="index.html">Home</a>\n' + '\n'.repeat(offset) +
      `<a href="${address}">Guide</a>`;
    for (const offset of [0, 1]) {
      const root = makeTree({ [EXCEPTIONS]: [row], 'src/cloudballoon/build.json': {},
        [PAGE]: page(offset), [assembledPage]: page(offset) });
      for (const [file, flags] of [[PAGE, []], [assembledPage, ['--assembled=' + join(root, 'assembly')]]]) {
        const result = runCheck('links', root, ['cloudballoon', ...flags]);
        assert.equal(result.code, offset, result.lines.join('\n'));
        if (offset) {
          assert.ok(result.lines.some(line => line.includes(file + ':3: leaves its product')));
          assert.ok(result.lines.some(line => line.includes('unused exception')));
          assert.match(result.last, /0 source-link exceptions used, 2 findings/);
        } else assert.match(result.last, /1 source-link exceptions used, 0 findings/);
      }
    }
  });

  it('reads script-written anchors beside a declared loader registration', () => {
    const script = 'dist/cloudsoup/parts/search-index.js';
    const result = run({ 'src/cloudsoup/build.json': { parts: { out: 'cloudsoup/parts', files: [{ name: 'search-index' }] } },
      'dist/cloudsoup/index.html': approved,
      [script]: 'window.CTales.parts.register("search-index",{"areas":[],"uncovered":[{"html":"<p>Item</p>"}]});\n' +
        'if (typeof document !== "undefined") document.body.innerHTML = `<a href="https://example.org/">Guide</a>`;' });
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes(script + ':2: leaves its product')));
  });

  it('refuses a retired count waiver even when the matching fault has moved', () => {
    const moved = '\n<a href="https://example.org/">Guide</a>';
    const result = run({ [PAGE]: moved }, [[PAGE, 'page', 'new-tab', 1]]);
    assert.equal(result.code, 1, result.last);
    assert.ok(result.lines.some(line => line.includes('expected a built file, output kind, rule, path, line and address')));
    assert.ok(result.lines.some(line => line.includes(PAGE + ':2: leaves its product')));
  });

  it('reconciles exceptions by exact occurrence rather than count', async () => {
    const { reconcileExceptions } = await import('../../../scripts/check/source-links/exceptions.mjs');
    const first = { path: PAGE, kind: 'page', rule: 'new-tab', site: 'cloudballoon', line: 2, address: away, message: 'leaves its product' };
    const second = { ...first, line: 3 };
    const other = { ...first, address: 'https://example.org/' };
    const row = [PAGE, 'page', 'new-tab', PAGE, 2, away];
    const old = [PAGE, 'page', 'new-tab', 1];
    const inspect = (problems, allowed) => reconcileExceptions({ problems, allowed, accepted: [old], sites: ['cloudballoon'] }).findings;
    assert.match(inspect([second], [old]).join('\n'), /index\.html:3:.*leaves its product/);
    assert.deepEqual(inspect([first], [row]), []);
    for (const moved of [second, other]) {
      const findings = inspect([moved], [row]);
      assert.ok(findings.some(finding => finding.includes(`:${moved.line}: leaves its product: ${moved.address}`)));
      assert.ok(findings.some(finding => finding.includes('unused exception')));
    }
    assert.match(inspect([first, first], [row]).join('\n'), /index\.html:2:.*leaves its product/);
    assert.match(inspect([], [row]).join('\n'), /unused exception/);
    assert.deepEqual(inspect([], []), []);
  });

  it('labels a compact exception registry diagnostic by row, not a fictitious line', () => {
    const result = run({ [PAGE]: approved, [EXCEPTIONS]: '[["bad"]]'});
    assert.equal(result.code, 1);
    assert.match(result.lines.join('\n'), /allowed\.json: row 1:/);
  });

  it('refuses an unknown waiver product before filtering the scope', () => {
    const unknown = PAGE.replaceAll('cloudballoon', 'cloudinvented');
    const sibling = PAGE.replaceAll('cloudballoon', 'cloudsoup');
    const row = file => [file, 'page', 'new-tab', file, 1, away];
    const root = makeTree({
      [EXCEPTIONS]: [row(unknown), row(sibling)],
      [PAGE]: '<a href="index.html">Home</a>',
      'src/cloudballoon/build.json': {},
      'src/cloudsunset/build.json': {},
      'dist/cloudsunset/index.html': '<a href="index.html">Home</a>',
    });
    for (const [check, scope] of [
      ['source-links/source-links', []],
      ['source-links/source-links', ['cloudballoon']],
      ['source-links/source-links', ['cloudballoon', '--dry']],
      ['links', ['cloudsunset']],
    ]) {
      const result = runCheck(check, root, scope);
      assert.equal(result.code, 1, result.lines.join('\n'));
      assert.match(result.lines.join('\n'), /allowed\.json: row 1:.*cloudinvented/);
      assert.doesNotMatch(result.lines.join('\n'), /allowed\.json: row 2:/);
    }
  });

  it('resolves literal link-attribute constants in script markup', () => {
    const script = "const target = ' target=\"_blank\" rel=\"noopener\"';\n" +
      "detail.innerHTML = '<a href=\"' + '../cloudsoup/index.html' + '\"' + target + '>Soup</a>';";
    const result = run({ [PAGE]: approved, [SCRIPT]: script });
    assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
  });

  it('runs the source law in the default links check on a product build', () => {
    const root = makeTree({ [EXCEPTIONS]: [], 'src/cloudballoon/build.json': {},
      [PAGE]: '<a href="index.html">Balloon</a><a href="https://example.org/">Guide</a>' });
    const result = runCheck('links', root);
    assert.equal(result.code, 1, result.stderr);
    assert.ok(result.lines.some(line => line.includes(PAGE + ':1: leaves its product without a new tab')));
  });

  it('fails if an exception is stale or if no built markup was read', () => {
    const stale = run({ [PAGE]: approved }, [[PAGE, 'page', 'aws-component', PAGE, 1, aws]]);
    assert.equal(stale.code, 1, stale.stderr);
    assert.ok(stale.lines.some(line => line.includes('unused exception')));
    const empty = run({ [SCRIPT]: '' });
    assert.equal(empty.code, 1, empty.stderr);
    assert.ok(empty.lines.some(line => line.includes('read no built pages')));
  });
});

function extractedRendererBundle(root) {
  copySourceFolder("src/shared/views/sources", join(root, "src/shared/views/sources"));
  copySourceFolder("src/shared/lib", join(root, "src/shared/lib"));
  const path = join(root, "src/shared/views/sources/source-links.mjs");
  const text = readFileSync(path, "utf8");
  const original = text.match(/function buildLinkLabel\([\s\S]*?^}/m)[0];
  const extracted = original.replace("function buildLinkLabel(key, word, escapeHtml)", "function buildLinkLabel(key, word, escapeHtml, readSourceWord, LABEL_FIELDS)");
  writeFileSync(join(root, "src/shared/views/sources/link-label.mjs"), "export " + extracted + "\n");
  writeFileSync(path, `import { buildLinkLabel } from "./link-label.mjs";\n` + text.replace(original, "").replace("buildLinkLabel(key, word, escapeHtml)", "buildLinkLabel(key, word, escapeHtml, readSourceWord, LABEL_FIELDS)"));
  const { text: bundle } = browserBundle(root, { contents: `import { renderSourceLinks } from "./src/shared/views/sources/source-links.mjs"; window.paint = renderSourceLinks;`, output: "proof.js" });
  return bundle;
}

it("checks an extracted label declaration reached by the canonical renderer", t => {
  t.after(removeTrees);
  const root = makeTree();
  const bundle = extractedRendererBundle(root);
  assert.match(bundle, /function buildLinkLabel/);
  assert.ok(emittedRendererGroups(bundle, root).some(group => group.path.endsWith("/link-label.mjs") && group.text.includes("function buildLinkLabel")));
  const altered = bundle.replace("Unknown source word slot ", "Unknown label ");
  assert.notEqual(altered, bundle);
  assert.throws(() => emittedRendererGroups(altered, root), /link-label\.mjs buildLinkLabel/);
});

it('checks emitted renderer groups through a symlinked source root', t => {
  t.after(removeTrees);
  const root = makeTree({ [EXCEPTIONS]: [], [PAGE]: approved });
  const alias = join(makeTree(), 'selected');
  symlinkSync(realpathSync(root), alias, 'dir');
  const bundle = extractedRendererBundle(alias);
  assert.ok(emittedRendererGroups(bundle, alias).some(group => group.path.endsWith('/link-label.mjs')));
  writeFileSync(join(alias, SCRIPT), bundle);
  const result = runCheck('source-links/source-links', alias);
  assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
  assert.match(result.last, /1 scripts read, 1 anchors read, 0 source-link exceptions used, 0 findings$/);
});

it('checks a bundled family renderer against the selected source root', t => {
  t.after(removeTrees);
  const root = makeTree({ [EXCEPTIONS]: [], [PAGE]: approved });
  const bundle = extractedRendererBundle(root);
  writeFileSync(join(root, SCRIPT), bundle);
  const result = runCheck('source-links/source-links', root);
  assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
  assert.match(result.last, /1 scripts read, 1 anchors read, 0 source-link exceptions used, 0 findings$/);
  const altered = bundle.replace('Unknown source word slot ', 'Unknown label ');
  assert.notEqual(altered, bundle);
  writeFileSync(join(root, SCRIPT), altered);
  const changed = runCheck('source-links/source-links', root);
  assert.equal(changed.code, 1, changed.lines.join('\n') || changed.stderr);
  assert.ok(changed.lines.some(line => line.includes(SCRIPT + ':') && line.includes('unresolved destination')));
});

it('checks unbundled family renderer declarations against the selected source root', t => {
  t.after(removeTrees);
  const root = makeTree({ [EXCEPTIONS]: [], [PAGE]: approved });
  copySourceFolder('src/shared/views/sources', join(root, 'src/shared/views/sources'));
  copySourceFolder('src/shared/lib', join(root, 'src/shared/lib'));
  const path = join(root, 'src/shared/views/sources/source-links.mjs');
  const source = readFileSync(path, 'utf8');
  const changed = source.replace('Unknown source word slot ', 'Unknown label ');
  assert.notEqual(changed, source);
  writeFileSync(path, changed);
  const declarations = changed.replace(/^import [^\n]*\n/gm, '').replace(/^export /gm, '').trim();
  writeFileSync(join(root, SCRIPT), declarations);
  const result = runCheck('source-links/source-links', root);
  assert.equal(result.code, 0, result.lines.join('\n') || result.stderr);
  assert.match(result.last, /1 scripts read, 1 anchors read, 0 source-link exceptions used, 0 findings$/);
});
