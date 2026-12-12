// The planted pages of the laws check: each is a made page (and the made stylesheet or script it loads), the made data its
// choices name, and the findings the check must give it; a page that must be green expects none. One plant for each way a
// price, a foreign choice or a foreign host reaches a page, and a lookalike that must stay green.

const QUESTION = "cloudballoon/groups/storage.json#questions[id=q-one]";
const OTHER_QUESTION = "cloudballoon/groups/storage.json#questions[id=q-two]";
const DATA = {
	[`${QUESTION}.choices[id=c-one]`]: { id: "c-one" },
	[`${QUESTION}.choices[id=c-two]`]: { id: "c-two" },
	[`${OTHER_QUESTION}.choices[id=c-nine]`]: { id: "c-nine" },
	[`${QUESTION}.ask`]: "Which one?",
	"cloudforest/deck.json#cards[id=k-one].wrong_choices[0]": { id: "w-one" },
	"cloudforest/deck.json#cards[id=k-one].answer": { id: "a-one" },
};
const context = {
	resolve: (ref) =>
		ref in DATA
			? { found: true, value: DATA[ref] }
			: { found: false, why: "the planted data holds no such place" },
};

const page = (body, head = "") =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title</title>\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>`;
const plant = (name, body, expect = [], extra = {}) => ({
	name,
	pages: { "index.html": page(body, extra.head) },
	assets: extra.assets,
	context,
	expect,
});

export const PLANTS = [
	plant(
		"a citation at text size beside a full-size disclosure",
		'<p><q>A passage</q> <a class="src" href="#q">source</a></p><button class="row-btn">Open</button>',
		[],
		{
			assets: {
				"app.css":
					".src { font-size: 1rem } .row-btn { min-block-size: 44px; min-inline-size: 44px }",
			},
		},
	),
	plant(
		"a disclosure one pixel too short",
		'<button class="row-btn">Open</button>',
		[".row-btn block target"],
		{
			assets: {
				"app.css": ".row-btn { min-inline-size: 44px; min-block-size: 43px }",
			},
		},
	),
	plant(
		"a quote link enlarges its line",
		'<p><q>A passage</q> <a class="src" href="#q">source</a></p>',
		[".src enlarges a running-text link"],
		{
			assets: {
				"app.css":
					".src { display: inline-flex; min-block-size: var(--target) }",
			},
		},
	),
	plant(
		"words with no price, and the lookalikes of one",
		[
			'<p data-label="a.b">Dollar</p>',
			'<p data-label="a.b">USD</p>',
			'<p data-label="a.b">Cost</p>',
			'<p data-label="a.b">5 GB</p>',
			'<p data-label="a.b">$</p>',
			'<p data-field="x/y.json#z">Costs $5 a month</p>',
			'<script>var price = "$5";</script>',
			"<template>$5</template>",
		].join("\n"),
	),
	plant(
		"a price with a dollar sign",
		'<p data-label="a.b">From $5 a month</p>',
		["holds a price"],
	),
	plant(
		"a price in euros after the figure",
		'<p data-label="a.b">3,50 € a month</p>',
		["holds a price"],
	),
	plant("a price with a code before the figure", "<p>USD 12.40</p>", [
		"holds a price",
	]),
	plant(
		"a price with a code after the figure",
		'<p data-supplement="s">12 USD</p>',
		["holds a price"],
	),
	plant("a price in words", '<p data-label="a.b">About 12 dollars</p>', [
		"holds a price",
	]),
	plant("a price in pounds", "<span>£0.50</span>", ["holds a price"]),
	plant(
		"every kind of choice of the data",
		[
			`<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c-one]">One</li><li data-choice-from="${QUESTION}.choices[id=c-two]">Two</li></ul>`,
			'<div data-choices-from="cloudforest/deck.json#cards[id=k-one]"><b data-choice-from="cloudforest/deck.json#cards[id=k-one].wrong_choices[0]">W</b><b data-choice-from="cloudforest/deck.json#cards[id=k-one].answer">A</b></div>',
		].join("\n"),
	),
	plant(
		"a choice the data does not hold",
		`<li data-choice-from="${QUESTION}.choices[id=c-invented]">Invented</li>`,
		["names no choice of the data"],
	),
	plant(
		"a place of the data that is no choice",
		`<li data-choice-from="${QUESTION}.ask">Which one?</li>`,
		["names no choice: its path does not end"],
	),
	plant(
		"a choice of another question inside this one",
		`<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c-one]">One</li><li data-choice-from="${OTHER_QUESTION}.choices[id=c-nine]">Nine</li></ul>`,
		["is no choice of that question or card"],
	),
	plant(
		"a question that shows no choice",
		`<ul data-choices-from="${QUESTION}"><li>One</li></ul>`,
		["shows no element marked data-choice-from", "carries no data-choice-from"],
	),
	plant(
		"a choice with no mark beside one that has it",
		`<ul data-choices-from="${QUESTION}"><li data-choice-from="${QUESTION}.choices[id=c-one]">One</li><li data-label="a.b">An invented fifth choice</li></ul>`,
		["<li> inside data-choices-from"],
	),
	plant("a price split by an inline tag", "<p><span>$</span>5 a month</p>", [
		"holds a price",
	]),
	plant("a price in a hidden subtree", "<div hidden><p>From $5</p></div>", [
		"holds a price",
	]),
	plant(
		"a price in an attribute a visitor hears",
		'<img src="a.svg" alt="" aria-label="Only $5 a month">',
		['aria-label="Only $5 a month" holds a price'],
	),
	plant("a price in cents", "<p>50 cents</p>", ["holds a price"]),
	plant("two blocks are no price", "<p>$</p><p>5 a month</p>"),
	plant(
		"a choice that names no file",
		'<li data-choice-from="#choices[0]">One</li>',
		["names no <product>/<file>"],
	),
	plant(
		"every address of the page’s own, and the links a reader follows",
		[
			'<a href="https://aws.example/page">AWS</a>',
			'<a href="//aws.example/page">AWS</a>',
			'<img src="../shared/a.svg" alt="">',
			'<img src="data:image/gif;base64,R0lG" alt="">',
			'<svg><use href="#a"></use></svg>',
			'<form action="#"></form>',
		].join("\n"),
		[],
		{
			head: '<link rel="stylesheet" href="../app.css"><link rel="canonical" href="https://aws.example/canonical"><script src="../app.js" defer></script><style>.a { background: url(../shared/a.svg) }</style>',
			assets: {
				"app.css":
					'@font-face { src: url("../shared/f.woff2") } .b { background: url(data:image/svg+xml,%3Csvg%3E) }',
				"app.js":
					"window.open('https://aws.example/x'); const link = 'https://aws.example/y'; fetch('../data.json');",
			},
		},
	),
	plant(
		"an image from another host",
		'<img src="https://cdn.example/a.png" alt="">',
		["<img> src loads https://cdn.example/a.png from another host"],
	),
	plant(
		"an image with no scheme and two slashes",
		'<img src="//cdn.example/a.png" alt="">',
		["src loads //cdn.example/a.png from another host"],
	),
	plant(
		"a stylesheet from another host",
		"",
		["<link> href loads https://fonts.example/css from another host"],
		{ head: '<link rel="stylesheet" href="https://fonts.example/css">' },
	),
	plant(
		"a preconnect to another host",
		"",
		["<link> href loads https://fonts.example from another host"],
		{ head: '<link rel="preconnect" href="https://fonts.example">' },
	),
	plant(
		"a script from another host",
		"",
		["<script> src loads https://cdn.example/a.js from another host"],
		{ head: '<script src="https://cdn.example/a.js"></script>' },
	),
	plant(
		"a frame from another host",
		'<iframe src="https://embed.example/x"></iframe>',
		["<iframe> src loads https://embed.example/x from another host"],
	),
	plant(
		"a source set from another host",
		'<img srcset="../a.png 1x, https://cdn.example/b.png 2x" alt="">',
		["srcset loads https://cdn.example/b.png from another host"],
	),
	plant(
		"a video poster from another host",
		'<video poster="https://cdn.example/p.png"></video>',
		["poster loads https://cdn.example/p.png from another host"],
	),
	plant(
		"a drawing that uses a file of another host",
		'<svg><use href="https://cdn.example/s.svg#a"></use></svg>',
		["<use> href loads https://cdn.example/s.svg#a from another host"],
	),
	plant(
		"a style attribute that loads another host",
		'<div style="background: url(https://cdn.example/b.png)">x</div>',
		["<div> style loads https://cdn.example/b.png from another host"],
	),
	plant(
		"a style block that loads another host",
		"",
		["a style loads https://cdn.example/b.png from another host"],
		{
			head: '<style>\n.a { background: url("https://cdn.example/b.png") }\n</style>',
		},
	),
	plant(
		"a refresh to another host",
		"",
		["<meta> content loads https://other.example/ from another host"],
		{
			head: '<meta http-equiv="refresh" content="0; url=https://other.example/">',
		},
	),
	plant(
		"a stylesheet that imports another host",
		"",
		[
			"app.css:1: loads https://fonts.example/css from another host",
			"app.css:1: loads https://fonts.example/css from another host",
		],
		{ assets: { "app.css": '@import url("https://fonts.example/css");' } },
	),
	plant(
		"a stylesheet whose url has no scheme and two slashes",
		"",
		["app.css:2: loads //fonts.example/f.woff2 from another host"],
		{
			assets: {
				"app.css": ".a {}\n@font-face { src: url(//fonts.example/f.woff2) }",
			},
		},
	),
	plant(
		"a script that fetches another host",
		"",
		["app.js:1: loads fetch('https://api.example/x from another host"],
		{ assets: { "app.js": "fetch('https://api.example/x');" } },
	),
	plant(
		"a script that opens a socket to another host",
		"",
		['loads new WebSocket("wss://live.example from another host'],
		{
			assets: {
				"app.js": 'const socket = new WebSocket("wss://live.example");',
			},
		},
	),
	plant(
		"a script that sets the source of an image to another host",
		"",
		['.src = "https://cdn.example/i.png from another host'],
		{ assets: { "app.js": 'image.src = "https://cdn.example/i.png";' } },
	),
	plant(
		"a script that imports another host",
		"",
		['import("https://cdn.example/m.js from another host'],
		{
			assets: {
				"app.js": 'const m = await import("https://cdn.example/m.js");',
			},
		},
	),
	plant(
		"an inline script that fetches another host",
		'<script>\nfetch("https://api.example/t");\n</script>',
		['index.html:9: loads fetch("https://api.example/t from another host'],
	),
	plant(
		"an inline script that is data",
		'<script type="application/json">{"a":"fetch(\'https://api.example/t\')"}</script>',
	),
	plant(
		"an event attribute that fetches another host",
		"<button onclick=\"fetch('https://api.example/t')\">x</button>",
		["loads fetch('https://api.example/t from another host"],
	),
	plant(
		"a base address of another host",
		"",
		["<base> href loads https://cdn.example/ from another host"],
		{ head: '<base href="https://cdn.example/">' },
	),
	plant("a base address of the site", "", [], { head: '<base href="/app/">' }),
	plant(
		"a form action of another host",
		'<form><button formaction="https://api.example/f">x</button></form>',
		["<button> formaction loads https://api.example/f from another host"],
	),
	plant(
		"a ping of another host",
		'<a href="../x" ping="https://count.example/p">x</a>',
		["<a> ping loads https://count.example/p from another host"],
	),
	plant(
		"a preloaded image set of another host",
		"",
		["<link> imagesrcset loads https://cdn.example/b.png from another host"],
		{
			head: '<link rel="preload" as="image" imagesrcset="a.png 1x, https://cdn.example/b.png 2x">',
		},
	),
	plant(
		"an alternate style sheet of another host",
		"",
		["<link> href loads https://cdn.example/a.css from another host"],
		{
			head: '<link rel="alternate stylesheet" href="https://cdn.example/a.css" title="t">',
		},
	),
	plant("an alternate of another kind is a declaration", "", [], {
		head: '<link rel="alternate" hreflang="de" href="https://cdn.example/de">',
	}),
	plant(
		"an address a browser reads as another host",
		'<img src="/\\cdn.example/a.png" alt="">',
		["loads /\\cdn.example/a.png from another host"],
	),
	plant(
		"a static import of another host",
		"",
		[
			'app.js:1: loads import x from "https://cdn.example/m.js from another host',
		],
		{ assets: { "app.js": 'import x from "https://cdn.example/m.js";' } },
	),
	plant(
		"a drawing file that links another host",
		"",
		["<image> href loads https://cdn.example/i.png from another host"],
		{
			assets: {
				"logo.svg":
					'<svg xmlns="http://www.w3.org/2000/svg"><image href="https://cdn.example/i.png"/></svg>',
			},
		},
	),
];

// Delivery laws do not depend on the held scope of the other judgements.
const machineFolders = [
	"Users/reader/file",
	"private/work",
	"tmp/build",
	"var/cache",
	"opt/tool",
].map((folder) => "/" + folder);
const machinePaths = [
	...machineFolders,
	"C:/project",
	"~/project",
	"file:///folder/page",
];
const homePath = "/" + "home/reader/project";
export const DELIVERY_PLANTS = [
	plant(
		"decoded js values",
		"",
		[
			"app.js:1: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"app.js:2: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"app.js:3: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"app.js:4: root path /photo.svg; use a relative address",
			"app.js:6: root path /photo.svg; use a relative address",
			"app.js:7: bare package specifier example; keep packages out of delivered files",
			"app.js:8: names node_modules; keep packages out of delivered files",
		],
		{
			assets: {
				"app.js":
					"const folder = '\\u002fhome/reader';\nconst second = '\\x2fhome/reader';\nconst template = `\\u{2f}home/reader`;\nfetch('\\/photo.svg');\nfetch('\\\n/photo.svg');\nimport('\\u0065xample');\nconst packageName = '\\x6eode_modules/example';",
			},
		},
	),
	plant("lawful decoded js paths", "", [], {
		assets: {
			"app.js":
				"fetch('\\x2e\\x2fphoto.svg');\nimport('\\x2f\\x2fexample.test/asset.js');\nconst relative = '\\x2e\\x2e\\x2fhome/reader';",
		},
	}),
	plant(
		"decoded markup values",
		"<p>&#47;home/reader</p>\n<p>&#x2f;home/reader</p>\n<p>&sol;home/reader</p>\n<img src='&sol;photo.svg'>\n<p>node&lowbar;modules/example</p>\n<p>&#10; &sol;home/reader</p>",
		[
			"index.html:8: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"index.html:9: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"index.html:10: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"index.html:11: root path /photo.svg; use a relative address",
			"index.html:12: names node_modules; keep packages out of delivered files",
			"index.html:13: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
		],
	),
	plant(
		"lawful decoded markup paths",
		"<a href='&period;&period;&sol;home/reader'>read</a>\n<a href='&sol;&sol;example.test/home/reader'>read</a>",
	),
	plant(
		"decoded css values",
		"",
		[
			"app.css:1: root path /photo.svg; use a relative address",
			"app.css:2: root path /theme.css; use a relative address",
			"app.css:3: root path /photo.svg; use a relative address",
			"app.css:4: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"app.css:5: names node_modules; keep packages out of delivered files",
		],
		{
			assets: {
				"app.css":
					"@media print { .x { background: u\\72l('/photo.svg'); } }\n@im\\70ort '\\2f theme.css';\n.x { background: url(\\2f photo.svg); }\n.x::after { content: '\\2f home/reader'; }\n.x::after { content: 'node\\5f modules'; }",
			},
		},
	),
	plant("lawful decoded css paths", "", [], {
		assets: {
			"app.css":
				"@im\\70ort '\\2e /theme.css';\n.x { background: u\\72l('\\2f \\2f example.test/photo.svg'); }\n.x { background: url(\\2e \\2e \\2f home/reader); }",
		},
	}),
	plant(
		"a package folder in the delivered page",
		'<script src="../node_modules/example/main.js"></script>',
		["index.html:8: names node_modules; keep packages out of delivered files"],
	),
	plant(
		"bare imports in a delivered script",
		"",
		[
			"app.js:1: bare package specifier example;",
			"app.js:2: bare package specifier @scope/example;",
			"app.js:3: bare package specifier example/feature;",
			"app.js:4: bare package specifier side-effect;",
		],
		{
			assets: {
				"app.js":
					'import x from "example";\nimport("@scope/example");\nexport { x } from "example/feature";\nimport "side-effect";',
			},
		},
	),
	plant("a machine folder in prose", `<p>See ${homePath}</p>`, [
		`index.html:8: machine path ${homePath}; keep machine folders out of delivered files`,
	]),
	plant(
		"machine paths in a delivered script",
		"",
		machinePaths.map(
			(path, index) => `app.js:${index + 1}: machine path ${path};`,
		),
		{
			assets: {
				"app.js": machinePaths.map((path) => JSON.stringify(path)).join("\n"),
			},
		},
	),
	plant(
		"root addresses in page links and resources",
		[
			'<a href="/page">Read</a>',
			'<img src="/image.svg" alt="">',
			'<img srcset="a.svg 1x, /double.svg 2x" alt="">',
			'<form action="/submit"></form>',
			'<div style="background: url(/image.svg)"></div>',
		].join("\n"),
		[
			"index.html:8: root path /page;",
			"index.html:9: root path /image.svg;",
			"index.html:10: root path /double.svg;",
			"index.html:11: root path /submit;",
			"index.html:12: root path /image.svg;",
		],
	),
	plant(
		"root addresses in styles, scripts and the loader list",
		"",
		[
			"app.css:1: root path /image.svg;",
			"app.css:2: root path /theme.css;",
			"app.js:1: root path /module.js;",
			"app.js:2: root path /dynamic.js;",
			"app.js:3: root path /record.json;",
			"parts.js:1: root path /part.js;",
		],
		{
			assets: {
				"app.css":
					'.a { background: url("/image.svg") }\n@import "/theme.css";',
				"app.js":
					'import "/module.js";\nimport("/dynamic.js");\nfetch("/record.json");',
				"parts.js":
					'window.CTales.parts.declare([{"name":"part","file":"/part.js"}]);',
			},
		},
	),
	plant(
		"relative addresses, links to other hosts and the file scheme alone",
		'<a href="//example.test/home/path">A link</a><img src="../var/image.svg" alt="">',
		[],
		{
			assets: {
				"app.js":
					'// works from file:// as from a host\nimport x from "./module.js";\nimport("../module.js");\nimport("https://example.test/module.js");\nfetch("records.json");',
				"app.css":
					'@import url("theme.css"); .a { background: url(../image.svg) }',
			},
		},
	),
];
