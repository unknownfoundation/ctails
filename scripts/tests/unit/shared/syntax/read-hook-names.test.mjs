import assert from "node:assert/strict";
import { it } from "node:test";

import { TEMPLATE_HOLE } from "../../../../shared/syntax/read-class-names.mjs";
import { readHookNames } from "../../../../shared/syntax/read-hook-names.mjs";

const readHooks = (source, path) => [...readHookNames(source, path)];

it("reads the custom properties, ids and data attributes of a stylesheet with their lines", () => {
	const source = [
		"/* --in-comment and #in-comment are not names */",
		".panel { --box-w: 4rem; inline-size: var(--box-w); }",
		"#panel-title, [data-pane] > a[data-pane-kind=open] { fill: url(#panel-clip); color: #fc0; }",
		'.panel::before { content: "#in-string"; }',
	].join("\n");

	assert.deepEqual(readHooks(source, "panel.css"), [
		{ kind: "custom property", name: "--box-w", line: 2 },
		{ kind: "data attribute", name: "data-pane", line: 3 },
		{ kind: "data attribute", name: "data-pane-kind", line: 3 },
		{ kind: "id", name: "panel-clip", line: 3 },
		{ kind: "id", name: "panel-title", line: 3 },
	]);
});

it("reads the ids a markup file defines and refers to, but not the links to page fragments", () => {
	const source = [
		'<!-- id="in-comment" -->',
		'<section id="box-w" aria-labelledby="box-title box-note" data-box-w>',
		'<label for="box-input">Box</label><svg><use href="#box-clip"/></svg>',
		'<a href="#section">Section</a><p id="row-{{index}}"></p>',
		"</section>",
	].join("\n");

	assert.deepEqual(readHooks(source, "box.html"), [
		{ kind: "data attribute", name: "data-box-w", line: 2 },
		{ kind: "id", name: "box-w", line: 2 },
		{ kind: "id", name: `row-${TEMPLATE_HOLE}`, line: 4 },
		{ kind: "id", name: "box-title", line: 2 },
		{ kind: "id", name: "box-note", line: 2 },
		{ kind: "id", name: "box-input", line: 3 },
		{ kind: "id", name: "box-clip", line: 3 },
	]);
});

it("reads names from strings, lookups and constants of a script and marks a computed part", () => {
	const source = [
		'const PANEL_ID = "box-panel";',
		'const NAME_PREFIX = "box-";',
		'const PRODUCT_ID = "cloudbox";',
		"const SEPARATOR_PREFIX = 7;",
		'element.style.setProperty("--box-w", width);',
		// biome-ignore lint/suspicious/noTemplateCurlyInString: The fixture is the source text of a script.
		'const markup = `<p id="item-${index}" data-item-kind="x"></p>`;',
		'const heading = section + "-h";',
		'page.getElementById(section + "-h");',
		'finder.querySelector("#box-input .item");',
		"const kind = element.dataset.itemKind;",
		"const part = id + '--name';",
	].join("\n");

	assert.deepEqual(
		readHooks(source, "box.mjs").map(({ kind, name, line, constant }) => [
			kind,
			name,
			line,
			constant,
		]),
		[
			["id", "box-panel", 1, "PANEL_ID"],
			["name prefix", "box-", 2, "NAME_PREFIX"],
			["id", "cloudbox", 3, "PRODUCT_ID"],
			["custom property", "--box-w", 5, undefined],
			["data attribute", "data-item-kind", 6, undefined],
			["id", `item-${TEMPLATE_HOLE}`, 6, undefined],
			["id", `${TEMPLATE_HOLE}-h`, 8, undefined],
			["id", "box-input", 9, undefined],
			["data attribute", "data-item-kind", 10, undefined],
		],
	);
});

it("reads IDs through the site's selector calls and ignores a quoted attribute value", () => {
	const source = [
		'findElement("input#find");',
		'findElements("input#find");',
		'selectElements("input#find");',
		'readQuizElement("input#find");',
		'listQuizElements("input#find");',
		"findElement('[data-value=\"#find\"]');",
	].join("\n");
	assert.deepEqual(readHooks(source, "selectors.mjs"), [
		{ kind: "id", name: "find", line: 1 },
		{ kind: "id", name: "find", line: 2 },
		{ kind: "id", name: "find", line: 3 },
		{ kind: "id", name: "find", line: 4 },
		{ kind: "id", name: "find", line: 5 },
		{ kind: "data attribute", name: "data-value", line: 6 },
	]);
});
