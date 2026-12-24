// Each price and host rule needs a reaching plant and a lawful lookalike.
import { posix } from "node:path";

const buildPageMarkup = (body, head = "") =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title</title>\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>`;
const buildPlant = (name, body, { expect = [], extra = {} } = {}) => ({
	name,
	pages: { "index.html": buildPageMarkup(body, extra.head) },
	assets: extra.assets,
	expect,
});

export const PLANTS = [
	buildPlant(
		"a citation at text size beside a full-size disclosure",
		// biome-ignore lint/security/noSecrets: Check plant for the source link and open control.
		'<p><q>A passage</q> <a class="src" href="#q">source</a></p><button class="row-button">Open</button>',
		{
			expect: [],
			extra: {
				assets: {
					"app.css":
						".src { font-size: 1rem } .row-button { min-block-size: 44px; min-inline-size: 44px }",
				},
			},
		},
	),
	buildPlant(
		"a disclosure one pixel too short",
		'<button class="row-button">Open</button>',
		{
			expect: [".row-button block target"],
			extra: {
				assets: {
					"app.css":
						".row-button { min-inline-size: 44px; min-block-size: 43px }",
				},
			},
		},
	),
	buildPlant(
		"a quote link enlarges its line",
		// biome-ignore lint/security/noSecrets: Check plant for a linked quotation.
		'<p><q>A passage</q> <a class="src" href="#q">source</a></p>',
		{
			expect: [".src enlarges a running-text link"],
			extra: {
				assets: {
					"app.css":
						".src { display: inline-flex; min-block-size: var(--target) }",
				},
			},
		},
	),
	buildPlant(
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
	buildPlant(
		"a price with a dollar sign",
		'<p data-label="a.b">From $5 a month</p>',
		{ expect: ["holds a price"] },
	),
	buildPlant(
		"a price in euros after the figure",
		'<p data-label="a.b">3,50 € a month</p>',
		{ expect: ["holds a price"] },
	),
	buildPlant("a price with a code before the figure", "<p>USD 12.40</p>", {
		expect: ["holds a price"],
	}),
	buildPlant(
		"a price with a code after the figure",
		'<p data-supplement="s">12 USD</p>',
		{ expect: ["holds a price"] },
	),
	buildPlant("a price in words", '<p data-label="a.b">About 12 dollars</p>', {
		expect: ["holds a price"],
	}),
	buildPlant("a price in pounds", "<span>£0.50</span>", {
		expect: ["holds a price"],
	}),
	buildPlant(
		"a price split by an inline tag",
		"<p><span>$</span>5 a month</p>",
		{
			expect: ["holds a price"],
		},
	),
	buildPlant(
		"a price in a hidden subtree",
		"<div hidden><p>From $5</p></div>",
		{
			expect: ["holds a price"],
		},
	),
	buildPlant(
		"a price in an attribute a visitor hears",
		'<img src="a.svg" alt="" aria-label="Only $5 a month">',
		{ expect: ['aria-label="Only $5 a month" holds a price'] },
	),
	buildPlant("a price in cents", "<p>50 cents</p>", {
		expect: ["holds a price"],
	}),
	buildPlant("two blocks are no price", "<p>$</p><p>5 a month</p>"),
	buildPlant(
		"every address of the page’s own, and the links a reader follows",
		[
			'<a href="https://aws.example/page">AWS</a>',
			'<a href="//aws.example/page">AWS</a>',
			'<img src="../shared/a.svg" alt="">',
			'<img src="data:image/gif;base64,R0lG" alt="">',
			'<svg><use href="#a"></use></svg>',
			'<form action="#"></form>',
		].join("\n"),
		{
			expect: [],
			extra: {
				head: '<link rel="stylesheet" href="../app.css"><link rel="canonical" href="https://aws.example/canonical"><script src="../app.js" defer></script><style>.a { background: url(../shared/a.svg) }</style>',
				assets: {
					"app.css":
						'@font-face { src: url("../shared/f.woff2") } .b { background: url(data:image/svg+xml,%3Csvg%3E) }',
					"app.js":
						"window.open('https://aws.example/x'); const link = 'https://aws.example/y'; fetch('../data.json');",
				},
			},
		},
	),
	buildPlant(
		"an image from another host",
		'<img src="https://cdn.example/a.png" alt="">',
		{ expect: ["<img> src loads https://cdn.example/a.png from another host"] },
	),
	buildPlant(
		"an image with no scheme and two slashes",
		'<img src="//cdn.example/a.png" alt="">',
		{ expect: ["src loads //cdn.example/a.png from another host"] },
	),
	buildPlant("a stylesheet from another host", "", {
		expect: ["<link> href loads https://fonts.example/css from another host"],
		extra: { head: '<link rel="stylesheet" href="https://fonts.example/css">' },
	}),
	buildPlant("a preconnect to another host", "", {
		expect: ["<link> href loads https://fonts.example from another host"],
		extra: { head: '<link rel="preconnect" href="https://fonts.example">' },
	}),
	buildPlant("a script from another host", "", {
		expect: ["<script> src loads https://cdn.example/a.js from another host"],
		extra: { head: '<script src="https://cdn.example/a.js"></script>' },
	}),
	buildPlant(
		"a frame from another host",
		'<iframe src="https://embed.example/x"></iframe>',
		{
			expect: ["<iframe> src loads https://embed.example/x from another host"],
		},
	),
	buildPlant(
		"a source set from another host",
		'<img srcset="../a.png 1x, https://cdn.example/b.png 2x" alt="">',
		{ expect: ["srcset loads https://cdn.example/b.png from another host"] },
	),
	buildPlant(
		"a video poster from another host",
		'<video poster="https://cdn.example/p.png"></video>',
		{ expect: ["poster loads https://cdn.example/p.png from another host"] },
	),
	buildPlant(
		"a drawing that uses a file of another host",
		'<svg><use href="https://cdn.example/s.svg#a"></use></svg>',
		{
			expect: [
				"<use> href loads https://cdn.example/s.svg#a from another host",
			],
		},
	),
	buildPlant(
		"a style attribute that loads another host",
		// biome-ignore lint/security/noSecrets: Check plant for an external CSS image address.
		'<div style="background: url(https://cdn.example/b.png)">x</div>',
		{
			expect: ["<div> style loads https://cdn.example/b.png from another host"],
		},
	),
	buildPlant("a style block that loads another host", "", {
		expect: ["a style loads https://cdn.example/b.png from another host"],
		extra: {
			head: '<style>\n.a { background: url("https://cdn.example/b.png") }\n</style>',
		},
	}),
	buildPlant("a refresh to another host", "", {
		expect: ["<meta> content loads https://other.example/ from another host"],
		extra: {
			head: '<meta http-equiv="refresh" content="0; url=https://other.example/">',
		},
	}),
	buildPlant("a stylesheet that imports another host", "", {
		expect: [
			"app.css:1: loads https://fonts.example/css from another host",
			"app.css:1: loads https://fonts.example/css from another host",
		],
		extra: {
			assets: { "app.css": '@import url("https://fonts.example/css");' },
		},
	}),
	buildPlant("a stylesheet whose url has no scheme and two slashes", "", {
		expect: ["app.css:2: loads //fonts.example/f.woff2 from another host"],
		extra: {
			assets: {
				"app.css": ".a {}\n@font-face { src: url(//fonts.example/f.woff2) }",
			},
		},
	}),
	buildPlant("a script that fetches another host", "", {
		expect: ["app.js:1: loads fetch('https://api.example/x from another host"],
		extra: { assets: { "app.js": "fetch('https://api.example/x');" } },
	}),
	buildPlant("a script that opens a socket to another host", "", {
		expect: ['loads new WebSocket("wss://live.example from another host'],
		extra: {
			assets: {
				"app.js": 'const socket = new WebSocket("wss://live.example");',
			},
		},
	}),
	buildPlant("a script that sets the source of an image to another host", "", {
		expect: ['.src = "https://cdn.example/i.png from another host'],
		extra: { assets: { "app.js": 'image.src = "https://cdn.example/i.png";' } },
	}),
	buildPlant("a script that imports another host", "", {
		expect: ['import("https://cdn.example/m.js from another host'],
		extra: {
			assets: {
				"app.js": 'const m = await import("https://cdn.example/m.js");',
			},
		},
	}),
	buildPlant(
		"an inline script that fetches another host",
		// biome-ignore lint/security/noSecrets: Check plant for a script request to a reserved example host.
		'<script>\nfetch("https://api.example/t");\n</script>',
		{
			expect: [
				'index.html:9: loads fetch("https://api.example/t from another host',
			],
		},
	),
	buildPlant(
		"an inline script that is data",
		'<script type="application/json">{"a":"fetch(\'https://api.example/t\')"}</script>',
	),
	buildPlant(
		"an event attribute that fetches another host",
		// biome-ignore lint/security/noSecrets: Check plant for an event handler request to a reserved example host.
		"<button onclick=\"fetch('https://api.example/t')\">x</button>",
		{ expect: ["loads fetch('https://api.example/t from another host"] },
	),
	buildPlant("a base address of another host", "", {
		expect: ["<base> href loads https://cdn.example/ from another host"],
		extra: { head: '<base href="https://cdn.example/">' },
	}),
	buildPlant("a base address of the site", "", {
		expect: [],
		extra: {
			head: '<base href="/app/">',
		},
	}),
	buildPlant(
		"a form action of another host",
		'<form><button formaction="https://api.example/f">x</button></form>',
		{
			expect: [
				"<button> formaction loads https://api.example/f from another host",
			],
		},
	),
	buildPlant(
		"a ping of another host",
		'<a href="../x" ping="https://count.example/p">x</a>',
		{ expect: ["<a> ping loads https://count.example/p from another host"] },
	),
	buildPlant("a preloaded image set of another host", "", {
		expect: [
			"<link> imagesrcset loads https://cdn.example/b.png from another host",
		],
		extra: {
			head: '<link rel="preload" as="image" imagesrcset="a.png 1x, https://cdn.example/b.png 2x">',
		},
	}),
	buildPlant("an alternate style sheet of another host", "", {
		expect: ["<link> href loads https://cdn.example/a.css from another host"],
		extra: {
			head: '<link rel="alternate stylesheet" href="https://cdn.example/a.css" title="t">',
		},
	}),
	buildPlant("an alternate of another kind is a declaration", "", {
		expect: [],
		extra: {
			head: '<link rel="alternate" hreflang="de" href="https://cdn.example/de">',
		},
	}),
	buildPlant(
		"an address a browser reads as another host",
		'<img src="/\\cdn.example/a.png" alt="">',
		{ expect: ["loads /\\cdn.example/a.png from another host"] },
	),
	buildPlant("a static import of another host", "", {
		expect: [
			'app.js:1: loads import x from "https://cdn.example/m.js from another host',
		],
		extra: {
			assets: { "app.js": 'import x from "https://cdn.example/m.js";' },
		},
	}),
	buildPlant("a drawing file that links another host", "", {
		expect: ["<image> href loads https://cdn.example/i.png from another host"],
		extra: {
			assets: {
				"logo.svg":
					'<svg xmlns="http://www.w3.org/2000/svg"><image href="https://cdn.example/i.png"/></svg>',
			},
		},
	}),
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
	["C:", "project"].join("/"),
	["~", "project"].join("/"),
	"file:///folder/page",
];
const homePath = posix.join("/", "home", "reader", "project");
export const DELIVERY_PLANTS = [
	buildPlant("decoded js values", "", {
		expect: [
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
		extra: {
			assets: {
				"app.js":
					// biome-ignore lint/security/noSecrets: Check plant for escaped paths and imports.
					"const folder = '\\u002fhome/reader';\nconst second = '\\x2fhome/reader';\nconst template = `\\u{2f}home/reader`;\nfetch('\\/photo.svg');\nfetch('\\\n/photo.svg');\nimport('\\u0065xample');\nconst packageName = '\\x6eode_modules/example';",
			},
		},
	}),
	buildPlant("lawful decoded js paths", "", {
		expect: [],
		extra: {
			assets: {
				"app.js":
					// biome-ignore lint/security/noSecrets: Check plant for escaped relative and network addresses.
					"fetch('\\x2e\\x2fphoto.svg');\nimport('\\x2f\\x2fexample.test/asset.js');\nconst relative = '\\x2e\\x2e\\x2fhome/reader';",
			},
		},
	}),
	buildPlant(
		"decoded markup values",
		// biome-ignore lint/security/noSecrets: Check plant for entity-encoded paths.
		"<p>&#47;home/reader</p>\n<p>&#x2f;home/reader</p>\n<p>&sol;home/reader</p>\n<img src='&sol;photo.svg'>\n<p>node&lowbar;modules/example</p>\n<p>&#10; &sol;home/reader</p>",
		{
			expect: [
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
		},
	),
	buildPlant(
		"lawful decoded markup paths",
		"<a href='&period;&period;&sol;home/reader'>read</a>\n<a href='&sol;&sol;example.test/home/reader'>read</a>",
	),
	buildPlant("decoded css values", "", {
		expect: [
			"app.css:1: root path /photo.svg; use a relative address",
			"app.css:2: root path /theme.css; use a relative address",
			"app.css:3: root path /photo.svg; use a relative address",
			"app.css:4: machine path " +
				"/" +
				"home/reader; keep machine folders out of delivered files",
			"app.css:5: names node_modules; keep packages out of delivered files",
		],
		extra: {
			assets: {
				"app.css":
					"@media print { .x { background: u\\72l('/photo.svg'); } }\n@im\\70ort '\\2f theme.css';\n.x { background: url(\\2f photo.svg); }\n.x::after { content: '\\2f home/reader'; }\n.x::after { content: 'node\\5f modules'; }",
			},
		},
	}),
	buildPlant("lawful decoded css paths", "", {
		expect: [],
		extra: {
			assets: {
				"app.css":
					"@im\\70ort '\\2e /theme.css';\n.x { background: u\\72l('\\2f \\2f example.test/photo.svg'); }\n.x { background: url(\\2e \\2e \\2f home/reader); }",
			},
		},
	}),
	buildPlant(
		"a package folder in the delivered page",
		'<script src="../node_modules/example/main.js"></script>',
		{
			expect: [
				"index.html:8: names node_modules; keep packages out of delivered files",
			],
		},
	),
	buildPlant("bare imports in a delivered script", "", {
		expect: [
			"app.js:1: bare package specifier example;",
			"app.js:2: bare package specifier @scope/example;",
			"app.js:3: bare package specifier example/feature;",
			"app.js:4: bare package specifier side-effect;",
		],
		extra: {
			assets: {
				"app.js":
					'import x from "example";\nimport("@scope/example");\nexport { x } from "example/feature";\nimport "side-effect";',
			},
		},
	}),
	buildPlant("a machine folder in prose", `<p>See ${homePath}</p>`, {
		expect: [
			`index.html:8: machine path ${homePath}; keep machine folders out of delivered files`,
		],
	}),
	buildPlant("machine paths in a delivered script", "", {
		expect: machinePaths.map(
			(path, index) => `app.js:${index + 1}: machine path ${path};`,
		),
		extra: {
			assets: {
				"app.js": machinePaths.map((path) => JSON.stringify(path)).join("\n"),
			},
		},
	}),
	buildPlant(
		"root addresses in page links and resources",
		[
			'<a href="/page">Read</a>',
			'<img src="/image.svg" alt="">',
			'<img srcset="a.svg 1x, /double.svg 2x" alt="">',
			'<form action="/submit"></form>',
			// biome-ignore lint/security/noSecrets: Check plant for an absolute CSS image address.
			'<div style="background: url(/image.svg)"></div>',
		].join("\n"),
		{
			expect: [
				"index.html:8: root path /page;",
				"index.html:9: root path /image.svg;",
				"index.html:10: root path /double.svg;",
				"index.html:11: root path /submit;",
				"index.html:12: root path /image.svg;",
			],
		},
	),
	buildPlant("root addresses in styles, scripts and the loader list", "", {
		expect: [
			"app.css:1: root path /image.svg;",
			"app.css:2: root path /theme.css;",
			"app.js:1: root path /module.js;",
			"app.js:2: root path /dynamic.js;",
			"app.js:3: root path /record.json;",
			"parts.js:1: root path /part.js;",
		],
		extra: {
			assets: {
				"app.css":
					'.a { background: url("/image.svg") }\n@import "/theme.css";',
				"app.js":
					'import "/module.js";\nimport("/dynamic.js");\nfetch("/record.json");',
				"parts.js":
					'window.CTales.parts.declare([{"name":"part","file":"/part.js"}]);',
			},
		},
	}),
	buildPlant(
		"relative addresses, links to other hosts and the file scheme alone",
		'<a href="//example.test/home/path">A link</a><img src="../var/image.svg" alt="">',
		{
			expect: [],
			extra: {
				assets: {
					"app.js":
						'// works from file:// as from a host\nimport x from "./module.js";\nimport("../module.js");\nimport("https://example.test/module.js");\nfetch("records.json");',
					"app.css":
						'@import url("theme.css"); .a { background: url(../image.svg) }',
				},
			},
		},
	),
];
