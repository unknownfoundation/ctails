// Plant short leading on inline grounds, outlines and underlines.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { findWrappedPaintFaults } from "../../../scripts/check/wrapped-paint/inspect.mjs";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

function faults(css) {
	let result;
	assert.doesNotThrow(() => {
		result = findWrappedPaintFaults(css);
	});
	assert.ok(Array.isArray(result), "the inspector returns its findings");
	return result;
}

describe("line-height of inline paint", () => {
	after(removeTrees);

	it("N168 checks built inline paint beside a block with the same leading", () => {
		const dist = "dist/cloudsoup/";
		const run = (inlineLeading) =>
			runCheck(
				"wrapped-paint",
				makeTree({
					[dist + "index.html"]:
						'<p><span class="caption">Caption that may wrap</span></p>',
					[dist + "details.html"]: '<p class="panel">A block that may wrap</p>',
					[dist + "cloudsoup.css"]:
						`.caption { background: gold; line-height: ${inlineLeading}; }
        .panel { background: gold; line-height: 1; }`,
				}),
			);
		const planted = run(1);
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			"wrapped-paint: cloudsoup .caption: line-height 1 is below 1.25 for wrapped inline paint",
			"wrapped-paint: 2 built pages read, 1 stylesheets read, 1 finding",
		]);
		const lawful = run(1.25);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"wrapped-paint: 2 built pages read, 1 stylesheets read, 0 findings",
		);
	});

	it("finds a short leading on an inline child after stylesheet minification", () => {
		const run = (leading) =>
			runCheck(
				"wrapped-paint",
				makeTree({
					"dist/cloudsoup/index.html":
						"<p><span>Caption that may wrap</span></p>",
					"dist/cloudsoup/cloudsoup.css": `p>span{background:gold;line-height:${leading}}`,
				}),
			);
		const planted = run(1);
		assert.equal(planted.code, 1, planted.lines.join("\n"));
		assert.match(planted.lines[0], /p > span: line-height 1 is below 1.25/);
		const lawful = run(1.25);
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	});

	it("refuses an empty build search in the default scope", () => {
		const result = runCheck("wrapped-paint", makeTree());
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"wrapped-paint: dist: no public product build to inspect",
			"wrapped-paint: 0 built pages read, 0 stylesheets read, 1 finding",
		]);
	});

	it("names the missing build of a selected public product", () => {
		const result = runCheck("wrapped-paint", makeTree(), ["cloudsoup"]);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"wrapped-paint: dist/cloudsoup: no product build to inspect",
			"wrapped-paint: 0 built pages read, 0 stylesheets read, 1 finding in cloudsoup",
		]);
	});

	it("N168 requires pages from a CSS-only product even beside a complete build", () => {
		const soup = "dist/cloudsoup/";
		const sunset = "dist/cloudsunset/";
		const files = {
			[soup + "index.html"]: "<p>Soup</p>",
			[soup + "app.css"]: "p { color: black }",
			[sunset + "app.css"]: "p { color: black }",
		};
		const planted = runCheck("wrapped-paint", makeTree(files));
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			"wrapped-paint: cloudsunset: no built pages",
			"wrapped-paint: 1 built pages read, 2 stylesheets read, 1 finding",
		]);
		const lawful = runCheck(
			"wrapped-paint",
			makeTree({ ...files, [sunset + "index.html"]: "<p>Sunset</p>" }),
		);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"wrapped-paint: 2 built pages read, 2 stylesheets read, 0 findings",
		);
	});

	for (const paint of [
		"background: gold",
		"outline: 2px solid black",
		"text-decoration: underline",
	]) {
		it("rejects a compact line-height with " + paint, () => {
			const css = (leading) =>
				`span.painted { ${paint}; line-height: ${leading} } span.plain { line-height: 1 }`;
			assert.deepEqual(faults(css(1)), [
				"span.painted: line-height 1 is below 1.25 for wrapped inline paint",
			]);
			assert.deepEqual(faults(css(1.25)), []);
		});
	}
	it("reads values from tokens, font shorthands and combined rules", () => {
		const css = `:root { --tight: 110%; --label: bold 16px/var(--tight) sans-serif }
      .label { font: var(--label) } .label:hover { text-decoration-line: underline }`;
		assert.match(faults(css)[0], /\.label:hover.*1\.1/);
	});

	it("leaves the continuous ground of a block and a one-line inline link alone", () => {
		assert.deepEqual(
			faults("a { display: inline-flex; background: gold; line-height: 1 }"),
			[],
		);
		assert.deepEqual(
			faults("a { white-space: nowrap; background: gold; line-height: 1 }"),
			[],
		);
	});

	for (const [name, css] of [
		[
			"an absolute line height and font size",
			"span.note { background: gold; font-size: 20px; line-height: 24px }",
		],
		[
			"relative leading",
			"span.note { box-shadow: 1px 1px 2px gold; line-height: 1.2em }",
		],
		[
			"a variable fallback",
			"span.note { border: 1px solid; line-height: var(--missing, 120%) }",
		],
	]) {
		it(`calculates the wrap ratio from ${name}`, () => {
			assert.deepEqual(faults(css), [
				"span.note: line-height 1.2 is below 1.25 for wrapped inline paint",
			]);
		});
	}

	it("uses the base class of a focused descendant", () => {
		assert.deepEqual(
			faults(
				".chip { line-height: 1 } .rail span.chip:hover { background-color: gold }",
			),
			[
				".rail span.chip:hover: line-height 1 is below 1.25 for wrapped inline paint",
			],
		);
	});

	for (const [name, css] of [
		[
			"unmatched units",
			"span.note { background: gold; font-size: 1rem; line-height: 20px }",
		],
		[
			"a circular token",
			":root { --circular: var(--circular) } span.note { background: gold; line-height: var(--circular) }",
		],
		["a page rule", "@page a { background: gold; line-height: 1 }"],
	]) {
		it(`leaves ${name} outside the inline ratio calculation`, () =>
			assert.deepEqual(faults(css), []));
	}

	it("checks implicit link decoration and skips suppressed paint", () => {
		const css = `
      a.implicit { line-height: 1 }
      a.undecorated { line-height: 1; text-decoration: none }
      span.plain { line-height: 1; font-weight: 600; color: gold }
      span.hidden { line-height: 1; display: none; background: gold }
      span.nowrap { line-height: 1; text-wrap: nowrap; background: gold }
      span.transparent { line-height: 1; background: transparent; outline: none }
      span.ground { line-height: 1; background-image: linear-gradient(red, blue) }
    `;
		assert.deepEqual(faults(css), [
			"a.implicit: line-height 1 is below 1.25 for wrapped inline paint",
			"span.ground: line-height 1 is below 1.25 for wrapped inline paint",
		]);
	});

	it("measures the outline in the link’s font size and floors a negative outline allowance at zero", () => {
		const css = `
      html { font-size: 16px; line-height: 1.5 }
      a:focus-visible { outline: .25em solid }
      .wrap a { font-family: serif; font-size: 20px }
      .negative a { font-family: serif; font-size: 20px }
      .negative a:focus-visible { outline-offset: -.5em }
      .unknown a { font-family: serif }
      .unknown a:focus-visible { outline-offset: 10% }
      .zero a { font-family: serif; font-size: 0px }`;
		assert.deepEqual(faults(css), [
			".wrap a:focus-visible: line-height 1.5 is below 1.75 for wrapped inline paint with its outline",
		]);
	});

	it("uses the normal minimum when the offset cancels the outline", () => {
		assert.deepEqual(
			faults(`
      body { font-size: 16px; line-height: 1.25 }
      a { font-family: serif }
      a:focus-visible { outline: 2px solid; outline-offset: -2px }
    `),
			[],
		);
	});

	it("needs a changed inline face and a known positive font size to find an outline allowance", () => {
		assert.deepEqual(
			faults(`
      a { font-size: 16px; line-height: 1.5 }
      a:focus-visible { outline: 4px solid }
      span.unknown-size { font-family: serif; line-height: 1.5 }
      span.unknown-size:focus-visible { outline: 4px solid }
      a.small { font-family: serif; font-size: 1px; line-height: 1.5 }
      a.small:focus-visible { outline: 1px solid }
    `),
			[
				"a.small:focus-visible: line-height 1.5 is below 3.25 for wrapped inline paint with its outline",
			],
		);
	});
	it("B8 refuses the inherited leading of a display-face link with an expanded focus outline", () => {
		const css = `
    :root { --type-body: 400 1rem/1.5 sans-serif; --focus-w: 3px; --focus-off: 2px; }
    html { font: var(--type-body); }
    :focus-visible { outline: var(--focus-w) solid black; outline-offset: var(--focus-off); }
    .see a { font-family: serif; font-weight: 600; }`;
		assert.match(faults(css)[0], /\.see a:focus-visible.*1\.5.*1\.875/);
		assert.deepEqual(faults(css + " .see a { line-height: 2; }"), []);
		assert.deepEqual(faults(css + " .see a { display: inline-block; }"), []);
	});
});
