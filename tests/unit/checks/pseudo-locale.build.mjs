// Exercise the command through a scratch site that builds a page and a registered loader part from both locales.
// Every planted build differs from the clean one by exactly one output. The live tree and old dist are witnesses.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";
import {
	pseudoLocale,
	markFormat,
} from "../../../scripts/check/pseudo-locale/locale.mjs";
import { scanMarkup } from "../../../scripts/check/pseudo-locale/scan.mjs";
import { scanPart } from "../../../scripts/check/pseudo-locale/parts.mjs";

const CHECK = "pseudo-locale";
const APP = "src/sample";
const POLICY = "scripts/check/pseudo-locale";
const BUILD = `import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const read = file => JSON.parse(readFileSync(file));
const words = read('src/sample/locales/ui.json');
const shared = read('src/shared/locales/shared.json');
const out = 'dist/sample';
mkdirSync(out + '/parts', {recursive:true});
const part = words.action;
const title = words.title;
const label = shared.next;
const plural = words.count.many.replace('{n}', 2);
const unit = words.duration.replace('{ms}', 40);
const fallback = words.retry;
const portrait = words.animal;
writeFileSync(out + '/index.html', '<title>' + title + '</title><button aria-label="' + label + '">'+plural+'</button><p>'+unit+'</p><p>'+fallback+'</p><img alt="'+portrait+'">');
writeFileSync(out + '/parts/result.js', 'window.CTales.parts.register("result",' + JSON.stringify({html:'<button>'+part+'</button>'}) + ');');
writeFileSync(out + '/parts/parts.json', JSON.stringify({parts:[{name:'result', file:'result.js'}]}));
`;
const PLANTS = [
	[
		"word assigned in a part",
		"part = words.action",
		'part = "Read"',
		'parts/result.js#html:1: <button> text "Read"',
	],
	[
		"title separator",
		"title = words.title",
		'title = words.title + " · " + shared.next',
		'<title> text "·"',
	],
	[
		"literal aria-label",
		"label = shared.next",
		'label = "Next"',
		'<button> aria-label "Next"',
	],
	[
		"plural by s",
		"plural = words.count.many.replace('{n}', 2)",
		"plural = words.count.one.replace('{n}', 2) + 's'",
		'<button> text "s"',
	],
	[
		"glued unit",
		"unit = words.duration.replace('{ms}', 40)",
		"unit = 40 + 'ms'",
		'<p> text "ms"',
	],
	[
		"missing-key fallback",
		"fallback = words.retry",
		'fallback = words.missing ?? "Retry"',
		'<p> text "Retry"',
	],
	[
		"filename used as a name",
		"portrait = words.animal",
		'portrait = "badger.svg".split(".")[0]',
		'<img> alt "badger"',
	],
];

function fixture(build = BUILD, extra = {}) {
	return makeTree({
		"package.json": { version: "1.0.0" },
		LICENSE: "Code licence",
		"LICENSE-CONTENT": "Content licence",
		[POLICY + "/sites.json"]: ["sample"],
		[POLICY + "/allowed.json"]: [],
		[APP + "/locales/ui.json"]: {
			action: "Read",
			title: "Results",
			count: { one: "{n} card", many: "{n} cards" },
			duration: "{ms} ms",
			retry: "Retry",
			animal: "Badger",
		},
		"src/shared/locales/shared.json": { next: "Next" },
		[APP + "/pages/config.mjs"]: {
			parts: { out: "sample/parts", files: [{ name: "result" }] },
		},
		["dist/sample/stale.html"]: "<p>Stale</p>",
		"scripts/build/build.mjs": build,
		"data/sample.json": {},
		...extra,
	});
}

describe("pseudo-locale", () => {
	after(removeTrees);
	it("holds each source-derived drawing to its own letter and leaves neighbouring text exposed", () => {
		const service = {
			name: "Amazon Elastic Block Store",
			unfold: { words: ["E", "B", "S"].map((letter) => ({ letter })) },
		};
		const context = {
			resolve: (key) => ({
				found: true,
				value: key === "service" ? service : service.name,
			}),
		};
		const html =
			'<i data-initial-field="name">E!</i><i data-initial-field="name">W</i>' +
			'<b data-unfold-field="service" data-letter-index="1">B Extra</b><b data-unfold-field="service" data-letter-index="2">B</b>';
		assert.deepEqual(
			scanMarkup({ html, site: "cloudsoup", file: "p", context }).findings,
			['p:1: <i> text "W"', 'p:1: <b> text "Extra"', 'p:1: <b> text "B"'],
		);
	});
	it("matches reordered fields once each when a service name contains its area name", () => {
		const html =
			'<title data-label-fill=\'{"area":{"field":"area"},"service":{"field":"service"}}\'>Storage Gateway ⟦S⟧ Storage Extra</title>';
		const resolve = (ref) => ({
			found: true,
			value: ref === "area" ? "Storage" : "Storage Gateway",
		});
		assert.deepEqual(
			scanMarkup({ html, file: "p", context: { resolve } }).findings,
			['p:1: <title> text "Extra"'],
		);
	});
	it("reads only the referenced part of an accessible name and of sheet editorial text", () => {
		const html =
			'<a data-field-aria="q" aria-label="⟦A⟧ New York Extra">New York</a>' +
			'<p data-editorial="samples.json#place">New <b>York</b> Extra</p>';
		const field = () => ({ found: true, value: "New York" });
		assert.deepEqual(
			scanMarkup({
				html,
				file: "p",
				context: { resolve: field, editorial: field },
			}).findings,
			[
				'p:1: <a> aria-label "Extra"',
				'p:1: <a> text "New York"',
				'p:1: <p> text "Extra"',
			],
		);
	});
	it("reads a Soup source link against the immediately preceding marked quotation", () => {
		const html =
			'<p class="aws"><q data-field="q">From AWS</q> <a class="src" aria-label="⟦S⟧ From AWS plus"></a></p>' +
			'<a class="src" aria-label="From AWS"></a>';
		const context = { resolve: () => ({ found: true, value: "From AWS" }) };
		assert.deepEqual(
			scanMarkup({ html, file: "p", site: "cloudsoup", context }).findings,
			['p:1: <a.src> aria-label "plus"', 'p:1: <a.src> aria-label "From AWS"'],
		);
	});
	it("keeps question source pointers and search heading IDs out of displayed loader text", () => {
		const part = (site, name, content) =>
			scanPart({
				site,
				name,
				file: "part.js",
				context: {},
				text:
					"window.CTales.parts.register(" +
					JSON.stringify(name) +
					"," +
					JSON.stringify(content) +
					");",
			}).findings;
		assert.deepEqual(
			part("cloudballoon", "quiz", {
				questions: [
					{ field: "groups/object.json#questions[0]", label: "Leak" },
				],
			}),
			['part.js#questions[0].label:1: <#document> text "Leak"'],
		);
		assert.deepEqual(
			part("cloudsoup", "search-index", {
				areas: [{ headingId: "results-storage", label: "Leak" }],
			}),
			['part.js#areas[0].label:1: <#document> text "Leak"'],
		);
	});
	it("recognises the Forest answer index by its card IDs and rejects a caption in their place", () => {
		function part(ids) {
			const name = "answer-index";
			const payload = gzipSync(JSON.stringify({ storage: ids })).toString(
				"base64",
			);
			const text =
				"window.CTales.parts.register(" +
				JSON.stringify(name) +
				"," +
				JSON.stringify(payload) +
				");";
			return scanPart({ name, text, file: "part.js", site: "cloudforest" });
		}
		assert.deepEqual(part(["amazon-s3/definition-2#job-to-name"]).findings, []);
		assert.throws(() => part(["A caption"]), /invalid Forest answer index/);
	});
	it("marks words and separators, rotates slots outside the marks, and distinguishes even identical plural forms", () => {
		const text = markFormat("{a} words → {b}: {c}{a}");
		assert.deepEqual(text.match(/\{\w+\}/g), ["{b}", "{c}", "{a}", "{a}"]);
		assert.equal(text.replace(/⟦[^⟧]+⟧|\{\w+\}|\s/g, ""), "");
		const words = pseudoLocale(
			{ n: { one: "{n}", many: "{n}" }, lines: ["Next"], _: "note" },
			"src/sample/locales/a.json",
		);
		assert.notEqual(words.n.one, words.n.many);
		assert.match(words.lines[0], /^⟦.+⟧$/);
		assert.equal(words._, "note");
	});
	it("builds both substituted locale trees into empty scratch output", () => {
		const root = fixture();
		const run = runCheck(CHECK, root);
		assert.equal(run.code, 0, run.lines.join("\n"));
		assert.match(
			run.last,
			/2 locale files read, 1 pages read, 1 loader parts read, 7 texts read, 0 exceptions read, 0 findings/,
		);
		assert.equal(
			readFileSync(join(root, "dist/sample/stale.html"), "utf8"),
			"<p>Stale</p>",
		);
		assert.equal(
			JSON.parse(readFileSync(join(root, APP, "locales/ui.json"))).retry,
			"Retry",
		);
	});
	for (const [name, original, fault, want] of PLANTS)
		it(name + " makes the command exit 1 on that finding alone", () => {
			const run = runCheck(CHECK, fixture(BUILD.replace(original, fault)));
			assert.equal(run.code, 1, run.last);
			assert.match(run.last, /1 finding$/);
			assert.ok(run.lines[0].endsWith(want), run.lines[0]);
		});
	it("reads source-owned text across inline nodes and still sees added words, attributes and unmarked data", () => {
		const html =
			'<p data-field="a" title="Café">New <b>York</b>Plus</p><i data-supplement="s">Region</i><p>Region</p>' +
			'<div data-label-fill=\'{"x":{"field":"a"}}\'>⟦N⟧ New <b>York</b> →</div><p data-field="missing">Unknown</p>';
		const context = {
			resolve: (ref) => ({ found: ref === "a", value: "New York" }),
			supplement: () => ({ found: true, value: "Region" }),
		};
		const result = scanMarkup({ html, file: "p.html", context });
		assert.deepEqual(
			result.findings.map((line) => line.split(":1: ")[1]),
			[
				'<p> title "Café"',
				'<p> text "Plus"',
				'<p> text "Region"',
				'<div> text "→"',
				'<p> text "Unknown"',
			],
		);
	});
	it("reads text attributes, title metadata and hidden markup, leaving scripts and machine attributes alone", () => {
		const html =
			'<meta property="og:title" content="Title"><script>Ignore()</script><p hidden>Hidden</p>' +
			'<input id="ignore" placeholder="Name"><template><img alt="Portrait" title="Help"></template>';
		assert.deepEqual(
			scanMarkup({ html, file: "p" }).findings.map(
				(line) => line.split(":1: ")[1],
			),
			[
				'<meta> content "Title"',
				'<p> text "Hidden"',
				'<input#ignore> placeholder "Name"',
				'<img> title "Help"',
				'<img> alt "Portrait"',
			],
		);
	});
	it("accepts question data only through the loader record’s own source pointer", () => {
		const question = { id: "first", situation: "Stored wording" };
		const context = {
			resolve: (ref) => ({ found: ref === "record", value: question }),
		};
		const part = (field) =>
			scanPart({
				name: "quiz",
				site: "cloudballoon",
				file: "quiz.js",
				context,
				text:
					'window.CTales.parts.register("quiz",' +
					JSON.stringify({ questions: [{ ...question, field }] }) +
					");",
			});
		assert.deepEqual(part("record").findings, []);
		assert.ok(
			part("wrong").findings.some((line) => line.includes("Stored wording")),
		);
	});
	it("reads nested markup and plain words inside a compressed loader payload", () => {
		const payload = gzipSync(
			JSON.stringify({
				records: [{ html: '<b title="Here">⟦B⟧</b>', label: "New" }],
			}),
		).toString("base64");
		const text =
			'window.CTales.parts.register("sample",' + JSON.stringify(payload) + ");";
		assert.deepEqual(
			scanPart({ file: "part.js", name: "sample", text }).findings,
			[
				'part.js#records[0].html:1: <b> title "Here"',
				'part.js#records[0].label:1: <#document> text "New"',
			],
		);
	});
	it("allows only the named element, target, file, site and mark, and rejects a stale exception", () => {
		const row = {
			site: "sample",
			file: "index.html",
			element: "title",
			target: "text",
			mark: "·",
			why: "paired in this title",
		};
		const options = {
			html: "<title>A · B →</title><p>·</p>",
			site: "sample",
			file: "index.html",
			allowed: [row],
		};
		assert.deepEqual(scanMarkup(options).findings, [
			'index.html:1: <title> text "A B →"',
			'index.html:1: <p> text "·"',
		]);
		for (const change of [
			{ file: "other" },
			{ site: "other" },
			{ html: '<p title="·">·</p>' },
		])
			assert.match(scanMarkup({ ...options, ...change }).findings[0], /·/);
		const run = runCheck(
			CHECK,
			fixture(BUILD, { [POLICY + "/allowed.json"]: [row] }),
		);
		assert.equal(run.code, 1);
		assert.match(run.lines[0], /unused separator exception/);
	});
	it("keeps an empty held list green, dry-runs unheld sites, and fails closed on empty output or a failed build", () => {
		const root = fixture(
			BUILD.replace("part = words.action", 'part = "Read"'),
			{ [POLICY + "/sites.json"]: [] },
		);
		const held = runCheck(CHECK, root);
		assert.equal(held.code, 0);
		assert.match(held.last, /11 plants read, 0 sites held/);
		assert.equal(runCheck(CHECK, root, ["--dry"]).code, 1);
		for (const [code, want] of [
			["", /wrote no dist/],
			['throw Error("failed build")', /pseudo build exited 1/],
		]) {
			const run = runCheck(CHECK, fixture(code));
			assert.equal(run.code, 1);
			assert.match(run.lines[0], want);
		}
	});
});
