// The planted pages of the laws check: each is a made page (and the made stylesheet or script it loads), the made data its
// choices name, and the findings the check must give it; a page that must be green expects none. One plant for each way a
// price, a foreign choice or a foreign host reaches a page, and a lookalike that must stay green.

const QUESTION = 'cloudballoon/groups/storage.json#questions[id=q-one]';
const OTHER_QUESTION = 'cloudballoon/groups/storage.json#questions[id=q-two]';
const DATA = {
  [`${QUESTION}.choices[id=c-one]`]: { id: 'c-one' },
  [`${QUESTION}.choices[id=c-two]`]: { id: 'c-two' },
  [`${OTHER_QUESTION}.choices[id=c-nine]`]: { id: 'c-nine' },
  [`${QUESTION}.ask`]: 'Which one?',
  'cloudforest/deck.json#cards[id=k-one].wrong_choices[0]': { id: 'w-one' },
  'cloudforest/deck.json#cards[id=k-one].answer': { id: 'a-one' },
};
const context = { resolve: (ref) => (ref in DATA ? { found: true, value: DATA[ref] } : { found: false, why: 'the planted data holds no such place' }) };

const page = (body, head = '') => `<!doctype html>\n<html lang="en">\n<head>\n<title>A title</title>\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>`;
const plant = (name, body, expect = [], extra = {}) => ({ name, pages: { 'index.html': page(body, extra.head) }, assets: extra.assets, context, expect });

export const PLANTS = [
  plant('a citation at text size beside a full-size disclosure', '<p><q>A passage</q> <a class="src" href="#q">source</a></p><button class="row-btn">Open</button>', [], {
    assets: { 'app.css': '.src { font-size: 1rem } .row-btn { min-block-size: 44px; min-inline-size: 44px }' },
  }),
  plant('a disclosure one pixel too short', '<button class="row-btn">Open</button>', ['.row-btn block target'], {
    assets: { 'app.css': '.row-btn { min-inline-size: 44px; min-block-size: 43px }' },
  }),
  plant('a quote link enlarges its line', '<p><q>A passage</q> <a class="src" href="#q">source</a></p>', ['.src enlarges a running-text link'], {
    assets: { 'app.css': '.src { display: inline-flex; min-block-size: var(--target) }' },
  }),
  plant('words with no price, and the lookalikes of one', [
    '<p data-label="a.b">Dollar</p>', '<p data-label="a.b">USD</p>', '<p data-label="a.b">Cost</p>', '<p data-label="a.b">5 GB</p>', '<p data-label="a.b">$</p>',
    '<p data-field="x/y.json#z">Costs $5 a month</p>', '<script>var price = "$5";</script>', '<template>$5</template>',
  ].join('\n')),
  plant('a price with a dollar sign', '<p data-label="a.b">From $5 a month</p>', ['holds a price']),
  plant('a price in euros after the figure', '<p data-label="a.b">3,50 € a month</p>', ['holds a price']),
  plant('a price with a code before the figure', '<p>USD 12.40</p>', ['holds a price']),
  plant('a price with a code after the figure', '<p data-supplement="s">12 USD</p>', ['holds a price']),
  plant('a price in words', '<p data-label="a.b">About 12 dollars</p>', ['holds a price']),
  plant('a price in pounds', '<span>£0.50</span>', ['holds a price']),
  plant('every kind of choice of the data', [
    `<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c-one]">One</li><li data-choice-from="${QUESTION}.choices[id=c-two]">Two</li></ul>`,
    '<div data-choices-from="cloudforest/deck.json#cards[id=k-one]"><b data-choice-from="cloudforest/deck.json#cards[id=k-one].wrong_choices[0]">W</b><b data-choice-from="cloudforest/deck.json#cards[id=k-one].answer">A</b></div>',
  ].join('\n')),
  plant('a choice the data does not hold', `<li data-choice-from="${QUESTION}.choices[id=c-invented]">Invented</li>`, ['names no choice of the data']),
  plant('a place of the data that is no choice', `<li data-choice-from="${QUESTION}.ask">Which one?</li>`, ['names no choice: its path does not end']),
  plant('a choice of another question inside this one', `<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c-one]">One</li><li data-choice-from="${OTHER_QUESTION}.choices[id=c-nine]">Nine</li></ul>`, ['is no choice of that question or card']),
  plant('a question that shows no choice', `<ul data-choices-from="${QUESTION}"><li>One</li></ul>`, ['shows no element marked data-choice-from', 'carries no data-choice-from']),
  plant('a choice with no mark beside one that has it', `<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c-one]">One</li><li data-label="a.b">An invented fifth choice</li></ul>`, ['<li> inside data-choices-from']),
  plant('a price split by an inline tag', '<p><span>$</span>5 a month</p>', ['holds a price']),
  plant('a price in a hidden subtree', '<div hidden><p>From $5</p></div>', ['holds a price']),
  plant('a price in an attribute a visitor hears', '<img src="a.svg" alt="" aria-label="Only $5 a month">', ['aria-label="Only $5 a month" holds a price']),
  plant('a price in cents', '<p>50 cents</p>', ['holds a price']),
  plant('two blocks are no price', '<p>$</p><p>5 a month</p>'),
  plant('a choice that names no file', '<li data-choice-from="#choices[0]">One</li>', ['names no <product>/<file>']),
  plant('every address of the page’s own, and the links a reader follows', [
    '<a href="https://aws.example/page">AWS</a>', '<a href="//aws.example/page">AWS</a>', '<img src="../shared/a.svg" alt="">', '<img src="data:image/gif;base64,R0lG" alt="">',
    '<svg><use href="#a"></use></svg>', '<form action="#"></form>',
  ].join('\n'), [], {
    head: '<link rel="stylesheet" href="../app.css"><link rel="canonical" href="https://aws.example/canonical"><script src="../app.js" defer></script><style>.a { background: url(../shared/a.svg) }</style>',
    assets: { 'app.css': '@font-face { src: url("../shared/f.woff2") } .b { background: url(data:image/svg+xml,%3Csvg%3E) }', 'app.js': "window.open('https://aws.example/x'); const link = 'https://aws.example/y'; fetch('../data.json');" },
  }),
  plant('an image from another host', '<img src="https://cdn.example/a.png" alt="">', ['<img> src loads https://cdn.example/a.png from another host']),
  plant('an image with no scheme and two slashes', '<img src="//cdn.example/a.png" alt="">', ['src loads //cdn.example/a.png from another host']),
  plant('a stylesheet from another host', '', ['<link> href loads https://fonts.example/css from another host'], { head: '<link rel="stylesheet" href="https://fonts.example/css">' }),
  plant('a preconnect to another host', '', ['<link> href loads https://fonts.example from another host'], { head: '<link rel="preconnect" href="https://fonts.example">' }),
  plant('a script from another host', '', ['<script> src loads https://cdn.example/a.js from another host'], { head: '<script src="https://cdn.example/a.js"></script>' }),
  plant('a frame from another host', '<iframe src="https://embed.example/x"></iframe>', ['<iframe> src loads https://embed.example/x from another host']),
  plant('a source set from another host', '<img srcset="../a.png 1x, https://cdn.example/b.png 2x" alt="">', ['srcset loads https://cdn.example/b.png from another host']),
  plant('a video poster from another host', '<video poster="https://cdn.example/p.png"></video>', ['poster loads https://cdn.example/p.png from another host']),
  plant('a drawing that uses a file of another host', '<svg><use href="https://cdn.example/s.svg#a"></use></svg>', ['<use> href loads https://cdn.example/s.svg#a from another host']),
  plant('a style attribute that loads another host', '<div style="background: url(https://cdn.example/b.png)">x</div>', ['<div> style loads https://cdn.example/b.png from another host']),
  plant('a style block that loads another host', '', ['a style loads https://cdn.example/b.png from another host'], { head: '<style>\n.a { background: url("https://cdn.example/b.png") }\n</style>' }),
  plant('a refresh to another host', '', ['<meta> content loads https://other.example/ from another host'], { head: '<meta http-equiv="refresh" content="0; url=https://other.example/">' }),
  plant('a stylesheet that imports another host', '', ['app.css:1: loads https://fonts.example/css from another host', 'app.css:1: loads https://fonts.example/css from another host'], { assets: { 'app.css': '@import url("https://fonts.example/css");' } }),
  plant('a stylesheet whose url has no scheme and two slashes', '', ['app.css:2: loads //fonts.example/f.woff2 from another host'], { assets: { 'app.css': '.a {}\n@font-face { src: url(//fonts.example/f.woff2) }' } }),
  plant('a script that fetches another host', '', ["app.js:1: loads fetch('https://api.example/x from another host"],{ assets: { 'app.js': "fetch('https://api.example/x');" } }),
  plant('a script that opens a socket to another host', '', ['loads new WebSocket("wss://live.example from another host'], { assets: { 'app.js': 'const socket = new WebSocket("wss://live.example");' } }),
  plant('a script that sets the source of an image to another host', '', ['.src = "https://cdn.example/i.png from another host'], { assets: { 'app.js': 'image.src = "https://cdn.example/i.png";' } }),
  plant('a script that imports another host', '', ['import("https://cdn.example/m.js from another host'], { assets: { 'app.js': 'const m = await import("https://cdn.example/m.js");' } }),
  plant('an inline script that fetches another host', '<script>\nfetch("https://api.example/t");\n</script>', ['index.html:9: loads fetch("https://api.example/t from another host']),
  plant('an inline script that is data', '<script type="application/json">{"a":"fetch(\'https://api.example/t\')"}</script>'),
  plant('an event attribute that fetches another host', '<button onclick="fetch(\'https://api.example/t\')">x</button>', ['loads fetch(\'https://api.example/t from another host']),
  plant('a base address of another host', '', ['<base> href loads https://cdn.example/ from another host'], { head: '<base href="https://cdn.example/">' }),
  plant('a base address of the site', '', [], { head: '<base href="/app/">' }),
  plant('a form action of another host', '<form><button formaction="https://api.example/f">x</button></form>', ['<button> formaction loads https://api.example/f from another host']),
  plant('a ping of another host', '<a href="../x" ping="https://count.example/p">x</a>', ['<a> ping loads https://count.example/p from another host']),
  plant('a preloaded image set of another host', '', ['<link> imagesrcset loads https://cdn.example/b.png from another host'], { head: '<link rel="preload" as="image" imagesrcset="a.png 1x, https://cdn.example/b.png 2x">' }),
  plant('an alternate style sheet of another host', '', ['<link> href loads https://cdn.example/a.css from another host'], { head: '<link rel="alternate stylesheet" href="https://cdn.example/a.css" title="t">' }),
  plant('an alternate of another kind is a declaration', '', [], { head: '<link rel="alternate" hreflang="de" href="https://cdn.example/de">' }),
  plant('an address a browser reads as another host', '<img src="/\\cdn.example/a.png" alt="">', ['loads /\\cdn.example/a.png from another host']),
  plant('a static import of another host', '', ['app.js:1: loads import x from "https://cdn.example/m.js from another host'], { assets: { 'app.js': 'import x from "https://cdn.example/m.js";' } }),
  plant('a drawing file that links another host', '', ['<image> href loads https://cdn.example/i.png from another host'], { assets: { 'logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://cdn.example/i.png"/></svg>' } }),
];
