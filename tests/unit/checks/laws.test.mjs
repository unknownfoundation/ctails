// Unit tests of the laws check (scripts/check/laws.mjs and laws/judge.mjs). Claims, from the family's laws and the data
// contract's "What a Page Never Does" (no amount of money; every choice is the data's; nothing from another host):
//   1. A text of the site's words holding a currency symbol beside a figure, a figure beside a currency code, or a figure beside
//      "dollars" or "euros" is a finding; the lookalikes (the word "dollar", "USD" alone, a lone "$", "5 GB") and a `data-field`
//      text are none, and neither is a price in a script or a template.
//   2. An element `data-choice-from` whose path ends in `choices[...]`, `wrong_choices[...]` or `answer` and that the data holds is no
//      finding; one the data does not hold, one that is no choice by its path, one with no file and one inside a
//      `data-choices-from` of another question are findings, and a question with no choice shown is one.
//   3. An address with a scheme or `//` in `src`, `srcset`, `poster`, a `link` that is no declaration, a drawing's `use`, `image`
//      or `script` href, a style (attribute, block or file), a refresh, an `@import`, and a script's `fetch`, `new WebSocket`,
//      `import()` or `.src =` is a finding; a link a reader follows, a relative address, a `data:` address, a canonical link and
//      a script that only names an address are none.
//   4. With the list of held sites empty the check is green and says it held no site; run on a site by `--dry` it counts the files
//      and texts it scanned and ends red where it read none.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../../../scripts/check/html.mjs';
import { judge } from '../../../scripts/check/laws/judge.mjs';
import { makeTree, runCheck, removeTrees } from './tree.mjs';

const QUESTION = 'cloudballoon/groups/g.json#questions[id=q1]';
const OTHER = 'cloudballoon/groups/g.json#questions[id=q2]';
const HELD = new Set([`${QUESTION}.choices[id=c1]`, `${QUESTION}.wrong_choices[0]`, `${QUESTION}.answer`, `${OTHER}.choices[id=c2]`, `${QUESTION}.ask`]);
const context = { resolve: (ref) => (HELD.has(ref) ? { found: true, value: {} } : { found: false, why: 'not in the made data' }) };

const run = (body, head = '', assets = []) => judge({ pages: [{ path: 'p.html', tree: parse(`<html><head>${head}</head><body>${body}</body></html>`) }], assets, context });
const findingsOf = (...args) => run(...args).findings;

describe('laws judge: price', () => {
  it('finds a price written with a symbol, a code or a word', () => {
    for (const text of ['From $5 a month', '3,50 €', 'USD 12.40', '12 USD', 'about 12 dollars', '£0.50']) {
      const findings = findingsOf(`<p data-label="a.b">${text}</p>`);
      assert.equal(findings.length, 1, text);
      assert.match(findings[0], /holds a price/);
    }
  });

  it('passes the lookalikes of a price', () => {
    for (const text of ['Dollar', 'USD', 'Cost', '5 GB', '$', 'Up to 5 services']) assert.deepEqual(findingsOf(`<p data-label="a.b">${text}</p>`), [], text);
  });

  it('does not read a text of the data, a script or a template for a price', () => {
    assert.deepEqual(findingsOf('<p data-field="a/b.json#c">Costs $5</p><script>var a = "$5";</script><template>$5</template>'), []);
  });

  it('reads an unmarked text, and a text of a supplement, as the site’s words', () => {
    assert.equal(findingsOf('<p>$5</p>').length, 1);
    assert.equal(findingsOf('<p data-supplement="s">$5</p>').length, 1);
  });
});

describe('laws judge: price, beyond one text node', () => {
  it('finds a price whose parts lie in different inline elements of one block', () => {
    for (const body of ['<p data-label="a.b"><span>$</span>5 a month</p>', '<p data-label="a.b"><b>5</b><b>0</b> cents</p>', '<p>From <i>$</i><i>5</i></p>']) {
      const findings = findingsOf(body);
      assert.equal(findings.length, 1, body);
      assert.match(findings[0], /holds a price/);
    }
  });

  it('does not join the texts of two blocks', () => {
    assert.deepEqual(findingsOf('<p data-label="a.b">$</p><p data-label="a.b">5 a month</p>'), []);
    assert.deepEqual(findingsOf('<ul><li>$</li><li>5</li></ul>'), []);
  });

  it('finds a price in the attributes a visitor hears or sees as text', () => {
    for (const attribute of ['aria-label', 'title', 'alt', 'placeholder']) {
      const findings = findingsOf(`<img ${attribute}="Only $5 a month" src="a.svg">`);
      assert.equal(findings.length, 1, attribute);
      assert.match(findings[0], new RegExp(`${attribute}="Only \\$5 a month" holds a price`));
    }
  });

  it('finds the other written forms of a price', () => {
    for (const text of ['50 cents', '$.50', '5 US dollars', '¢50', '€,50', '12 euros', '£5']) {
      assert.equal(findingsOf(`<p>${text}</p>`).length, 1, text);
    }
  });

  it('holds the text of a hidden subtree like any other', () => {
    assert.equal(findingsOf('<div hidden><p data-label="a.b">From $5</p></div>').length, 1);
  });

  it('passes the lookalikes of the other forms', () => {
    for (const text of ['percent', '5 percent', 'Cents', 'a dollar', '4.5 stars', 'USD only']) assert.deepEqual(findingsOf(`<p>${text}</p>`), [], text);
  });
});

describe('laws judge: choice', () => {
  it('passes a choice the data holds, of each kind of path, and counts it', () => {
    const body = `<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c1]">a</li><li data-choice-from="${QUESTION}.wrong_choices[0]">b</li><li data-choice-from="${QUESTION}.answer">c</li></ul>`;
    const result = run(body);
    assert.deepEqual(result.findings, []);
    assert.equal(result.counts['shown choices'], 3);
  });

  it('finds a choice the data does not hold, and a place that is no choice by its path', () => {
    assert.match(findingsOf(`<li data-choice-from="${QUESTION}.choices[id=invented]">x</li>`)[0], /names no choice of the data: not in the made data/);
    assert.match(findingsOf(`<li data-choice-from="${QUESTION}.ask">x</li>`)[0], /names no choice: its path does not end in choices/);
  });

  it('finds a choice with no file, and a choice of another question inside this one', () => {
    assert.match(findingsOf('<li data-choice-from="#choices[0]">x</li>')[0], /names no <product>\/<file>/);
    const body = `<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c1]">a</li><li data-choice-from="${OTHER}.choices[id=c2]">b</li></ul>`;
    assert.match(findingsOf(body)[0], /is no choice of that question or card/);
  });

  it('finds a choice of a question that carries no mark, beside one that does', () => {
    const marked = `<li data-choice-from="${QUESTION}.choices[id=c1]">a</li>`;
    for (const unmarked of ['<li data-label="a.b">An invented fifth choice</li>', '<button type="button">Another</button>', '<label>Third</label>']) {
      const findings = findingsOf(`<ul data-choices-from="${QUESTION}">${marked}${unmarked}</ul>`);
      assert.equal(findings.length, 1, unmarked);
      assert.match(findings[0], /inside data-choices-from="[^"]+" carries no data-choice-from: a choice with no source/);
    }
  });

  it('passes a choice whose button lies inside a marked item, and a container whose other children are no choices', () => {
    const body = `<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c1]"><button type="button">a</button></li></ul><div data-choices-from="${QUESTION}"><p>The question</p><b data-choice-from="${QUESTION}.answer">c</b></div>`;
    assert.deepEqual(findingsOf(body), []);
  });

  it('finds a question that shows no choice', () => {
    assert.match(findingsOf(`<ul data-choices-from="${QUESTION}"><li>a</li></ul>`)[0], /shows no element marked data-choice-from/);
  });

  it('leaves alone an element with the attribute data-choice, which a page of its own may use for other things', () => {
    assert.deepEqual(findingsOf('<button data-choice="recycle-bin" data-label="a.b">x</button>'), []);
  });
});

describe('laws judge: another host', () => {
  it('finds an address of another host in each place a page, a style or a script can load one', () => {
    const cases = [
      ['<img src="https://cdn.test/a.png" alt="">', ''],
      ['<img src="//cdn.test/a.png" alt="">', ''],
      ['<img srcset="../a.png 1x, https://cdn.test/b.png 2x" alt="">', ''],
      ['<video poster="https://cdn.test/p.png"></video>', ''],
      ['<iframe src="https://cdn.test/f"></iframe>', ''],
      ['<svg><use href="https://cdn.test/s.svg#a"></use></svg>', ''],
      ['<div style="background: url(https://cdn.test/b.png)"></div>', ''],
      ['', '<link rel="stylesheet" href="https://cdn.test/a.css">'],
      ['', '<link rel="preconnect" href="https://cdn.test">'],
      ['', '<script src="https://cdn.test/a.js"></script>'],
      ['', '<style>.a { background: url("https://cdn.test/b.png") }</style>'],
      ['', '<meta http-equiv="refresh" content="0; url=https://other.test/">'],
    ];
    for (const [body, head] of cases) {
      const findings = findingsOf(body, head);
      assert.equal(findings.length, 1, body + head);
      assert.match(findings[0], /from another host$/);
    }
  });

  it('reads the text of an inline script, with its line, and not the text of a script that is data', () => {
    const findings = findingsOf('<p>x</p>\n<script>\nfetch("https://evil.example/t");\n</script>');
    assert.equal(findings.length, 1);
    assert.match(findings[0], /^p\.html:3: loads fetch\("https:\/\/evil\.example\/t from another host$/);
    assert.deepEqual(findingsOf('<script type="application/json">{"a":"fetch(\'https://evil.example/t\')"}</script>'), []);
    assert.equal(findingsOf('<script type="module">import("https://evil.example/m.js")</script>').length, 1);
  });

  it('reads the handler of an event attribute as a script', () => {
    assert.equal(findingsOf('<button onclick="fetch(\'https://evil.example/t\')">x</button>').length, 1);
  });

  it('finds the base address of another host, which every relative load then follows', () => {
    assert.match(findingsOf('', '<base href="https://cdn.example/">')[0], /<base> href loads https:\/\/cdn\.example\/ from another host/);
    assert.deepEqual(findingsOf('', '<base href="/app/">'), []);
  });

  it('finds an address in formaction, ping and the source set of a preload', () => {
    assert.equal(findingsOf('<form><button formaction="https://evil.example/f">x</button></form>').length, 1);
    assert.equal(findingsOf('<a href="../x" ping="https://evil.example/p https://other.example/q">x</a>').length, 2);
    assert.equal(findingsOf('', '<link rel="preload" as="image" imagesrcset="a.png 1x, https://evil.example/b.png 2x">').length, 1);
  });

  it('finds an alternate style sheet as a load and an alternate of another kind as none', () => {
    assert.equal(findingsOf('', '<link rel="alternate stylesheet" href="https://cdn.example/a.css" title="t">').length, 1);
    assert.deepEqual(findingsOf('', '<link rel="alternate" hreflang="de" href="https://cdn.example/de">'), []);
  });

  it('finds an address that a browser reads as another host though it is written otherwise', () => {
    for (const address of ['/\\evil.example/x.png', '\\\\evil.example/x.png', 'ht\ttps://evil.example/x.png', 'https:\n//evil.example/x.png', ' \thttps://evil.example/x.png']) {
      assert.equal(findingsOf(`<img src="${address}" alt="">`).length, 1, JSON.stringify(address));
    }
  });

  it('finds a static import of another host in a script file and in an inline script', () => {
    for (const text of ['import x from "https://evil.example/m.js";', 'import { a, b } from \'//evil.example/m.js\';', 'export * from "https://evil.example/m.js";', 'import "https://evil.example/side.js";']) {
      assert.equal(findingsOf('', '', [{ path: 'a.js', kind: 'js', text }]).length, 1, text);
      assert.equal(findingsOf(`<script type="module">${text}</script>`).length, 1, text);
    }
    assert.deepEqual(findingsOf('', '', [{ path: 'a.js', kind: 'js', text: 'import { a } from "./a.mjs"; const note = "from https://evil.example";' }]), []);
  });

  it('reads the address of a refresh only in a meta that refreshes', () => {
    assert.deepEqual(findingsOf('', '<meta name="description" content="see url=https://other.test/ for more"><meta charset="utf-8">'), []);
  });

  it('finds an address of another host in a stylesheet, a script and a drawing file, with its line', () => {
    const css = findingsOf('', '', [{ path: 'a.css', kind: 'css', text: '.a {}\n@import url("https://cdn.test/f.css");' }]);
    assert.match(css[0], /^a\.css:2: loads https:\/\/cdn\.test\/f\.css from another host$/);
    const scripts = ["fetch('https://api.test/x')", 'new WebSocket("wss://live.test")', 'import("https://cdn.test/m.js")', 'image.src = "https://cdn.test/i.png"'];
    for (const text of scripts) assert.equal(findingsOf('', '', [{ path: 'a.js', kind: 'js', text }]).length, 1, text);
    const drawing = findingsOf('', '', [{ path: 'l.svg', kind: 'svg', text: '<svg><image href="https://cdn.test/i.png"/></svg>' }]);
    assert.match(drawing[0], /<image> href loads https:\/\/cdn\.test\/i\.png from another host/);
  });

  it('passes the links a reader follows, relative and data addresses, a canonical link and a script that only names an address', () => {
    const body = '<a href="https://aws.test/x">AWS</a><img src="../a.svg" alt=""><img src="data:image/gif;base64,R0lG" alt=""><svg><use href="#a"></use></svg>';
    const head = '<link rel="canonical" href="https://aws.test/c"><link rel="stylesheet" href="../a.css"><style>.a { background: url(../a.svg) }</style>';
    const assets = [{ path: 'a.css', kind: 'css', text: '@font-face { src: url("../f.woff2") } .b { background: url(data:image/svg+xml,%3Csvg%3E) }' }, { path: 'a.js', kind: 'js', text: "window.open('https://aws.test/x'); const link = 'https://aws.test/y'; fetch('../d.json');" }];
    assert.deepEqual(findingsOf(body, head, assets), []);
  });
});

describe('laws judge: the family target', () => {
  const inspect = text => findingsOf('<p class="aws"><q>A passage</q> <a class="src" href="#q">source</a></p>' +
    '<p class="nocard"><span>A result</span><a class="src" href="#q">Source page</a></p><button class="row-btn">Open</button>',
    '', [{ path: 'app.css', kind: 'css', text }]);

  it('allows text-sized citations and a full target on the same link class used as a standalone action', () => {
    assert.deepEqual(inspect('.src { font-size: 1rem } .nocard .src { display: inline-flex; min-height: 2.75rem }'), []);
  });
  it('allows a full target on the source link beside the retirement status and successor', () => {
    const body = '<p class="retire"><span class="retire-summary"><span>Retiring</span>' +
      '<span>Successor</span><a class="src" href="#q">source</a></span></p>';
    const css = [{ path: 'app.css', kind: 'css', text: '.retire .src { min-block-size: var(--target) }' }];
    assert.deepEqual(findingsOf(body, '', css), []);
    assert.match(findingsOf(body.replace('retire-summary', 'sentence'), '', css)[0], /running-text link/);
  });
  it('rejects a citation target that interrupts the line, including inside a media query', () => {
    assert.match(inspect('@media (max-width: 40rem) { .aws .src { display: inline-block; min-height: var(--target) } }')[0], /running-text link/);
  });
  it('checks both dimensions of a row button, including the exact boundary and a later override', () => {
    const full = '.row-btn { min-width: 44px; min-height: 44px }';
    assert.deepEqual(inspect(full), []);
    for (const property of ['min-width', 'min-height']) {
      assert.match(inspect(full + ' .row-btn { ' + property + ': 43px }')[0], /\.row-btn .*target/);
    }
  });
  it('rejects a family target token below 44 CSS pixels', () => {
    assert.match(inspect(':root { --target: 2.6875rem }')[0], /--target/);
  });
  it('allows a responsive control to shrink into an allocated grid column', () => {
    assert.deepEqual(inspect('.row-btn { width: 100%; min-width: 0; min-height: 44px }'), []);
  });
  it('holds the same boundary in a style attribute and the page’s own stylesheet', () => {
    assert.deepEqual(findingsOf('<p>Use <a style="font-size: 1rem" href="#x">this</a>.</p>'), []);
    assert.match(findingsOf('<button style="block-size: 43px">Go</button>')[0], /button block target/);
    assert.match(findingsOf('<ul><li><a href="#x">Go</a></li></ul>', '<style>li > a { min-height: 40px }</style>')[0], /li > a block target/);
  });
  it('distinguishes a link in a definition from a linked list item, using the markup', () => {
    const css = [{ path: 'app.css', kind: 'css', text: '.example { min-height: 43px }' }];
    assert.deepEqual(findingsOf('<dl><dt>Term</dt><dd>See <em><a class="example" href="#x">this</a></em>.</dd></dl>', '', css), []);
    assert.match(findingsOf('<ul><li><a class="example" href="#x">This</a></li></ul>', '', css)[0], /below 44px/);
    assert.match(findingsOf('<p>Choose <button class="example">Go</button>.</p>', '', css)[0], /below 44px/);
    assert.match(findingsOf('<p>Choose <a class="chip example" href="#x">This</a>.</p>', '', css)[0], /below 44px/);
  });
});

describe('laws check', () => {
  after(removeTrees);

  it('passes a text-sized source and exits 1 when a standalone button loses one pixel', () => {
    const page = '<p><q>A passage</q> <a href="#q" style="font-size: 1rem">source</a></p><button>Open</button>';
    const check = height => runCheck('laws', makeTree({
      'src/apps/cloudsoup/dist/cloudsoup/index.html': '<style>button { min-height: ' + height + 'px }</style>' + page,
    }), ['cloudsoup', '--dry']);
    const full = check(44);
    assert.equal(full.code, 0);
    assert.match(full.last, /2 targets read, 0 findings in cloudsoup$/);
    const short = check(43);
    assert.equal(short.code, 1);
    assert.match(short.last, /2 targets read, 1 finding in cloudsoup$/);
    assert.ok(short.lines.some(line => line.includes('button block target is below 44px')));
  });

  it('is green with the list of held sites empty, says it held no site and has read its planted pages', () => {
    const result = runCheck('laws', makeTree());
    assert.equal(result.code, 0);
    assert.match(result.last, /^laws: \d+ planted pages read, 0 sites held, 0 pages read, 0 scanned files read, 0 scanned texts read, 0 shown choices read, 0 targets read, 0 findings$/);
  });

  it('counts the files and texts it scanned on a site read by --dry, and finds a price', () => {
    const page = '<html><head><link rel="stylesheet" href="../a.css"></head><body><p data-label="a.b">Fine</p></body></html>';
    const files = { 'src/apps/cloudsoup/dist/cloudsoup/index.html': page, 'src/apps/cloudsoup/dist/cloudsoup/a.css': '.a { color: red }' };
    const green = runCheck('laws', makeTree(files), ['cloudsoup', '--dry']);
    assert.equal(green.code, 0);
    assert.match(green.last, /1 sites held, 1 pages read, 2 scanned files read, 1 scanned texts read, 0 shown choices read, 0 targets read, 0 findings in cloudsoup$/);
    const red = runCheck('laws', makeTree({ ...files, 'src/apps/cloudsoup/dist/cloudsoup/index.html': page.replace('Fine', 'From $5') }), ['cloudsoup', '--dry']);
    assert.equal(red.code, 1);
    assert.ok(red.lines.some((line) => line.includes('the text "From $5" holds a price')));
  });

  const path = 'src/apps/cloudballoon/dist/cloudballoon/index.html';
  const held = { 'scripts/check/laws/sites.json': ['cloudballoon'] };
  const reveal = '<span>$</span><span>25</span>';
  const neighbours = '<p data-supplement="currency"><span>$</span></p>\n<p data-supplement="amount"><span>25</span></p>';

  it('N146 keeps price pieces in separate marked paragraphs independent', () => {
    const green = runCheck('all', makeTree({
      ...held, [path]: '<p data-supplement="total">25 units</p>\n' + neighbours,
    }), ['--check=laws']);
    assert.equal(green.code, 0);
    assert.ok(green.lines.some(line => /1 sites held, 1 pages read, 1 scanned files read, 3 scanned texts read, 0 shown choices read, 0 targets read, 0 findings$/.test(line)));
    assert.equal(green.last, 'all: 1 checks run, 0 failed');
  });

  it('N146 reconstructs a price across inline children of a marked paragraph', () => {
    const red = runCheck('all', makeTree({
      ...held, [path]: `<p data-supplement="total">${reveal}</p>\n` + neighbours,
    }), ['--check=laws']);
    assert.equal(red.code, 1, red.lines.join('\n'));
    assert.deepEqual(red.lines.filter(line => line.includes('holds a price')), [
      `laws: ${path}:1: the text "$25" holds a price`,
    ]);
    assert.ok(red.lines.some(line => /1 sites held, 1 pages read, 1 scanned files read, 3 scanned texts read, 0 shown choices read, 0 targets read, 1 finding$/.test(line)));
    assert.equal(red.last, 'all: 1 checks run, 1 failed');
  });

  it('ends red, naming the reason, where a held site has no built file', () => {

    const result = runCheck('laws', makeTree({ 'src/apps/cloudsoup/x.mjs': '// x\n' }), ['cloudsoup', '--dry']);
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('laws: read no pages: a held site has no built page (build the site)'));
    assert.ok(result.lines.includes('laws: read no scanned files: a held site has no built page, stylesheet or script'));
  });
});

it('tells the reader how to audit an explicitly named unheld product', () => {
  const result = runCheck('laws', makeTree({ 'src/apps/cloudforest/.keep': '' }), ['cloudforest']);
  assert.equal(result.code, 1);
  assert.match(result.lines.join('\n'), /cloudforest.*--dry/);
});

it('names each held product with no built page even with a populated sibling', () => {
  const result = runCheck('laws', makeTree({
    'scripts/check/laws/sites.json': ['cloudsoup', 'cloudforest'],
    'src/apps/cloudsoup/dist/cloudsoup/index.html': '<p data-label="a.b">Fine</p>',
    'src/apps/cloudforest/.keep': '',
  }));
  assert.equal(result.code, 1, result.lines.join('\n'));
  assert.ok(result.lines.includes('laws: cloudforest: no built page (build the site)'));
});

it('names the registered grouped command for an unheld product', () => {
  const result = runCheck('laws', makeTree({ 'src/apps/cloudforest/.keep': '' }), ['cloudforest']);
  assert.equal(result.code, 1);
  assert.match(result.lines.join('\n'), /npm run check -- laws cloudforest --dry/);
});
