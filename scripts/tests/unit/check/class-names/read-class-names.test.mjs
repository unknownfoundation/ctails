import assert from "node:assert/strict";
import { it } from "node:test";

import {
	readMarkupClassNames,
	readSelectorClassNames,
} from "../../../../check/class-names/read-class-names.mjs";

it("decodes the Unicode limit and replaces out-of-range and surrogate CSS escapes", () => {
	const selectors = [
		".limit-\\10ffff {}",
		".beyond-\\110000 {}",
		".zero-\\0 {}",
		".first-surrogate-\\d800 {}",
		".last-surrogate-\\" + (0xdfff).toString(16) + " {}",
		".after-surrogate-\\e000 {}",
	].join("\n");

	assert.deepEqual(
		[...readSelectorClassNames(selectors)],
		[
			{ name: "limit-\u{10ffff}", line: 1 },
			{ name: "beyond-\ufffd", line: 2 },
			{ name: "zero-\ufffd", line: 3 },
			{ name: "first-surrogate-\ufffd", line: 4 },
			{ name: "last-surrogate-\ufffd", line: 5 },
			{ name: "after-surrogate-\ue000", line: 6 },
		],
	);
});

it("counts selector lines across block boundaries, declarations and nested rules", () => {
	const source = [
		"",
		'@import url("asset.css");.first { --key: 1; }.second {}',
		"@media (width > 20em) { .third {} }",
		'@supports selector(.fourth) { [class="fifth"] {} }',
	].join("\n");

	assert.deepEqual(
		[...readSelectorClassNames(source)],
		[
			{ name: "first", line: 2 },
			{ name: "second", line: 2 },
			{ name: "third", line: 3 },
			{ name: "fourth", line: 4 },
			{ name: "fifth", line: 4 },
		],
	);
});

it("reads each possible class and only the arguments that name classes", () => {
	const source = [
		'element.className = visible ? "shown" : "hidden";',
		'element.setAttribute("role", "region");',
		'element.other.add("discarded");',
		'element.classList.replace("previous", "current");',
		'element.classList.toggle("open", "force");',
		`element.className = \`slot-\${2}\`;`,
		"element.className = prefix + suffix;",
		'element.className = "guide " + unknown;',
		'element.className = unknown + " ready";',
		'element.className = "left" - "right";',
		'element.setAttribute("class", "chosen", "ignored");',
		'element.role = "region";',
	].join("\n");

	assert.deepEqual(
		[...readMarkupClassNames(source, "page.mjs")],
		[
			{ name: "shown", line: 1 },
			{ name: "hidden", line: 1 },
			{ name: "previous", line: 4 },
			{ name: "current", line: 4 },
			{ name: "open", line: 5 },
			{ name: "slot-2", line: 6 },
			{ line: 7, reason: "class value depends on a non-literal expression" },
			{ name: "guide", line: 8 },
			{ line: 8, reason: "class value depends on a non-literal expression" },
			{ name: "ready", line: 9 },
			{ line: 9, reason: "class value depends on a non-literal expression" },
			{ line: 10, reason: "class value depends on a non-literal expression" },
			{ name: "chosen", line: 11 },
		],
	);
});

it("locates stylesheet selectors and a class after intervening markup", () => {
	const markup = [
		"<p>.example {}</p>",
		"<style>",
		".embedded {}",
		"</style>",
		"<p",
		'  class="shown {{mode}}">',
		"After",
		"</p>",
	].join("\n");

	assert.deepEqual(
		[...readMarkupClassNames(markup, "page.html")],
		[
			{ name: "embedded", line: 3 },
			{ name: "shown", line: 6 },
		],
	);
});

it("reads nested selectors and class attributes without counting declarations or other attributes", () => {
	const source = [
		"/* .hidden */",
		'@scope (.frame) { :is(.Heading, [class~="btn"], [title=".ignored"]) { content: ".ignored"; } }',
	].join("\n");

	assert.deepEqual(
		[...readSelectorClassNames(source)],
		[
			{ name: "frame", line: 2 },
			{ name: "Heading", line: 2 },
			{ name: "btn", line: 2 },
		],
	);
});

it("reads authored HTML and DOM class values and reports a dynamic class slot", () => {
	const source = [
		'const markup = `<p class="Heading $' + '{name} ready">Welcome</p>`;',
		'element.className = "btn ready";',
		'element.classList.toggle("selected", condition);',
		'element.setAttribute("class", "open");',
		'const prose = "class=unrelated";',
	].join("\n");

	assert.deepEqual(
		[...readMarkupClassNames(source, "src/site/views/card.mjs")],
		[
			{ line: 1, reason: "class value depends on a non-literal expression" },
			{ name: "Heading", line: 1 },
			{ name: "ready", line: 1 },
			{ name: "btn", line: 2 },
			{ name: "ready", line: 2 },
			{ name: "selected", line: 3 },
			{ name: "open", line: 4 },
		],
	);
});

it("reads executable inline scripts and skips plain text and linked script bodies", () => {
	const markup = [
		'<script type="text/plain">An editorial note.</script>',
		'<script src="linked.js">element.className = "ignored";</script>',
		'<script type="  MoDuLe  ">export const active = true; element.className = "ready";</script>',
	].join("\n");

	assert.deepEqual(
		[...readMarkupClassNames(markup, "src/site/views/card.html")],
		[{ name: "ready", line: 3 }],
	);
});

it("joins literal markup while preserving names in existing authored fragments", () => {
	const source = [
		"const literal = '<p class=\"reading-' + 'panel\">Read</p>';",
		"const fragment = '<p class=\"reading-panel' + theme + '\">Read</p>';",
	].join("\n");

	assert.deepEqual(
		[...readMarkupClassNames(source, "src/site/views/card.mjs")],
		[
			{ name: "reading-panel", line: 1 },
			{ name: "reading-panel", line: 2 },
		],
	);
});

it("reads complete class names assembled from literal parts in a template", () => {
	assert.deepEqual(
		[
			...readMarkupClassNames(
				`element.setAttribute("class", \`navigation-\${"cfg"} reading-panel\`);`,
				"src/site/views/card.mjs",
			),
		],
		[
			{ name: "navigation-cfg", line: 1 },
			{ name: "reading-panel", line: 1 },
		],
	);
});
