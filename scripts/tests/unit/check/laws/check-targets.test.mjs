import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import { BUILT_EVIDENCE } from "../../../../check/built-evidence/settings.mjs";
import { checkTargets } from "../../../../check/laws/check-targets.mjs";

const BELOW_44_PX_PATTERN = /below 44px/;

const RUNNING_TEXT_LINK_PATTERN = /running-text link/;

const ROW_BUTTON_TARGET_PATTERN = /\.row-button .*target/;

const TARGET_PATTERN = /--target/;

const BUTTON_BLOCK_TARGET_PATTERN = /button block target/;

const LI_BLOCK_TARGET_PATTERN = /li > a block target/;

const readFindings = (body, head = "", assets = []) => {
	const pages = [
		{
			path: "p.html",
			tree: parseHtml(`<html><head>${head}</head><body>${body}</body></html>`),
		},
	];
	const findings = [];
	checkTargets(pages, assets, {
		findings,
		settings: BUILT_EVIDENCE.laws.targets,
	});
	return findings;
};

const checkInput = (text) =>
	readFindings(
		'<p class="aws"><q>A passage</q> <a class="src" href="#q">source</a></p>' +
			'<p class="no-card"><span>A result</span><a class="src" href="#q">Source page</a></p><button class="row-button">Open</button>',
		"",
		[{ path: "app.css", kind: "css", text }],
	);

const checkSelector = (selector, size = 43) =>
	readFindings(
		'<section><button class="Row" id="Choice">Open</button></section>',
		"",
		[
			{
				path: "app.css",
				kind: "css",
				text: `${selector} { min-height: ${size}px }`,
			},
		],
	);

describe("laws judge: the family target", () => {
	for (const selector of [
		"button",
		"BUTTON",
		"button.Row#Choice",
		"BuTtOn.Row#Choice",
		"section > .Row",
		"SeCtIoN > .Row",
	]) {
		it(`checks the target size selected by ${selector}`, () => {
			assert.deepEqual(checkSelector(selector), [
				`app.css:1: ${selector} block target is below 44px (min-height: 43px)`,
			]);
		});
	}

	it("allows the minimum target and keeps classes and IDs case-sensitive", () => {
		assert.deepEqual(checkSelector("SECTION > BUTTON.Row#Choice", 44), []);
		assert.deepEqual(checkSelector("BUTTON.row, BUTTON#choice"), []);
	});

	it("allows text-sized citations and a full target on the same link class used as a standalone action", () => {
		assert.deepEqual(
			checkInput(
				".src { font-size: 1rem } .no-card .src { display: inline-flex; min-height: 2.75rem }",
			),
			[],
		);
	});
	it("allows a full target on the source link beside the retirement status and successor", () => {
		const body =
			'<p class="retire"><span class="retire-summary"><span>Retiring</span>' +
			'<span>Successor</span><a class="src" href="#q">source</a></span></p>';
		const css = [
			{
				path: "app.css",
				kind: "css",
				text: ".retire .src { min-block-size: var(--target) }",
			},
		];

		assert.deepEqual(readFindings(body, "", css), []);
		assert.match(
			readFindings(body.replace("retire-summary", "sentence"), "", css)[0],
			RUNNING_TEXT_LINK_PATTERN,
		);
	});
	it("rejects a citation target that interrupts the line, including inside a media query", () => {
		assert.match(
			checkInput(
				"@media (max-width: 40rem) { .aws .src { display: inline-block; min-height: var(--target) } }",
			)[0],
			RUNNING_TEXT_LINK_PATTERN,
		);
	});
	it("checks both dimensions of a row button, including the exact boundary and a later override", () => {
		const full = ".row-button { min-width: 44px; min-height: 44px }";

		assert.deepEqual(checkInput(full), []);
		for (const property of ["min-width", "min-height"]) {
			assert.match(
				checkInput(`${full} .row-button { ${property}: 43px }`)[0],
				ROW_BUTTON_TARGET_PATTERN,
			);
		}
	});
	it("rejects a family target token below 44 CSS pixels", () => {
		assert.match(
			checkInput(":root { --target: 2.6875rem }")[0],
			TARGET_PATTERN,
		);
	});
	it("allows a responsive control to shrink into an allocated grid column", () => {
		assert.deepEqual(
			checkInput(".row-button { width: 100%; min-width: 0; min-height: 44px }"),
			[],
		);
	});
	it("holds the same boundary in a style attribute and the page’s own stylesheet", () => {
		assert.deepEqual(
			readFindings('<p>Use <a style="font-size: 1rem" href="#x">this</a>.</p>'),
			[],
		);
		assert.match(
			readFindings('<button style="block-size: 43px">Go</button>')[0],
			BUTTON_BLOCK_TARGET_PATTERN,
		);
		assert.match(
			readFindings(
				'<ul><li><a href="#x">Go</a></li></ul>',
				"<style>li > a { min-height: 40px }</style>",
			)[0],
			LI_BLOCK_TARGET_PATTERN,
		);
	});
	it("distinguishes a link in a definition from a linked list item, using the markup", () => {
		const css = [
			{ path: "app.css", kind: "css", text: ".example { min-height: 43px }" },
		];

		assert.deepEqual(
			readFindings(
				'<dl><dt>Term</dt><dd>See <em><a class="example" href="#x">this</a></em>.</dd></dl>',
				"",
				css,
			),
			[],
		);
		assert.match(
			readFindings(
				'<ul><li><a class="example" href="#x">This</a></li></ul>',
				"",
				css,
			)[0],
			BELOW_44_PX_PATTERN,
		);
		assert.match(
			readFindings(
				'<p>Choose <button class="example">Go</button>.</p>',
				"",
				css,
			)[0],
			BELOW_44_PX_PATTERN,
		);
		assert.match(
			readFindings(
				'<p>Choose <a class="chip example" href="#x">This</a>.</p>',
				"",
				css,
			)[0],
			BELOW_44_PX_PATTERN,
		);
	});
});
