import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCheckSummary } from "../../../../shared/repository/command-metadata.mjs";
import {
	INERT_INLINE_NOTE,
	expectInlineFinding,
	listScriptAttributes,
} from "../../../../shared/testing/fixtures/inline-script-values.mjs";
import {
	prepareInterfaceSources,
	formatSourceReceipt,
} from "./fixtures/interface-sources.mjs";

import {
	checkInterfaceSources,
	checkLocaleGuide,
} from "../../../../check/interface-words/interface-words.mjs";

const EXPECTED_1_FINDING_BOUNDARY_PATTERN = /1 finding\b/;
const EXPECTED_19_FINDINGS_PATTERN = /19 findings/;
const INTERFACE_WORDS_0_FINDINGS_PATTERN = /interface-words: .*0 findings/;
const UNREGISTERED_SERVICE_SELECTION_PATTERN =
	/card\.mjs:7: textContent "Service selection"/;
const TRAILING_0_FINDINGS_PATTERN = /0 findings$/;

const check = (files, selectedProduct, hasSelectedSite = !selectedProduct) => {
	const evidence = prepareInterfaceSources(files);
	return checkInterfaceSources(
		{ ...evidence, selectedProduct, hasSelectedSite },
		(rule, findings, reads) => formatCheckSummary(rule, findings, { reads }),
	);
};
const runWithSources = (files, examine) =>
	examine(formatSourceReceipt(check(files)));

const checkInlineWords = (html) => {
	const report = check({
		"src/shared/features/control.mjs": "export const total = 2;",
		"src/cloudballoon/components/control.html": html,
	});
	assert.ok(report);
	return { ...report, last: report.lines.at(-1) };
};
const script = 'node.title = "Return to cards";';
const inlineFinding = /control\.html:\d+: title "Return to cards"$/;
const inlineCount =
	/1 shared sources read, 1 site sources read, 0 build sources read, 1 finding$/;

test("interface words preserves the count beside an inert inline note", () => {
	const live = `<script type="  text/javascript  ">${script}</script>`;
	for (const firstLine of ["", INERT_INLINE_NOTE]) {
		const result = checkInlineWords(`${firstLine}\n${live}`);
		expectInlineFinding(result, inlineCount, inlineFinding);
	}
});

test("interface words applies its script type and src policy", () => {
	for (const { attributes, wordsRead } of listScriptAttributes()) {
		const result = checkInlineWords(
			`\n<script${attributes}>${script}</script>`,
		);
		assert.equal(result.code, Number(wordsRead), attributes);
		assert.match(
			result.last,
			wordsRead ? inlineCount : new RegExp(TRAILING_0_FINDINGS_PATTERN),
			attributes,
		);
		if (wordsRead) assert.match(result.lines[0], inlineFinding, attributes);
	}
});

test("refuses a site that the selected root does not supply", () => {
	const result = check({}, "missing-site");
	assert.equal(result.code, 1);
	assert.ok(
		result.lines.includes("interface-words: missing-site: unknown site"),
	);
});

test("the locales guide names the source and browser checks and identifies record words", () => {
	const command =
		"tests/browser/shared/support/addresses/interface-words/run.mjs";
	const guide = [
		"npm run check -- interface-words",
		`node ${command} all`,
		"Generated product records provide the words that a page marks with data-field.",
	].join("\n");
	assert.deepEqual(
		checkLocaleGuide(guide, (path) => path === command),
		[],
	);
	assert.deepEqual(
		checkLocaleGuide(guide, () => false),
		[
			"docs/family/locales.md: name the available browser interface-word command",
		],
	);
	assert.deepEqual(
		checkLocaleGuide("", () => false),
		[
			"docs/family/locales.md: name the source interface-word command",
			"docs/family/locales.md: name the available browser interface-word command",
			"docs/family/locales.md: explain which words come from records and how to mark their source",
		],
	);
});

const WORDS = "Service selection";

const PLANTS = {
	"src/shared/features/write.js": [
		"node.textContent = 'Text written by script';",
		'node.innerText = "Another script word";',
		"node['outerHTML'] = '<strong>Replacement text</strong>';",
		"node.setAttribute(\n  'aria-label', 'Attribute written by script');",
		"node.insertAdjacentHTML('beforeend', '<span title=\"Inserted label\">Inserted markup</span>');",
		'node.placeholder = enabled ? `Enter a name` : word("player.name");',
		"node.ariaLabel = 'Reflected label';",
		"const TITLE = 'Named literal'; node.title = TITLE;",
		"node.append('Appended text', document.createTextNode('Created text'));",
	].join("\n"),
	"src/sample/components/heading.mjs": [
		`export const heading = title => \`<h2>Template text \${title}</h2>\`;`,
		`export const option = active => \`<li>\${active ? "Conditional text" : ""}</li>\`;`,
		'export const image = `<img alt="Component image" title="Component title">`;',
	].join("\n"),
	"src/sample/components/heading.html":
		"<h1>Component markup</h1><input placeholder=Search>",
	"src/sample/components/heading.css":
		'h2::before { content: "Generated text" / "Spoken generated text"; }',
};

test("check discovers and refuses letters in scripts, templates, markup and CSS content", () => {
	runWithSources(PLANTS, ({ status, stdout }) => {
		assert.equal(status, 1, stdout);
		for (const word of [
			"Text written by script",
			"Another script word",
			"Replacement text",
			"Attribute written by script",
			"Inserted label",
			"Inserted markup",
			"Enter a name",
			"Reflected label",
			"Named literal",
			"Appended text",
			"Created text",
			"Template text",
			"Conditional text",
			"Component image",
			"Component title",
			"Component markup",
			"Search",
			"Generated text",
			"Spoken generated text",
		]) {
			assert.ok(stdout.includes(JSON.stringify(word)), stdout);
		}
		assert.match(stdout, EXPECTED_19_FINDINGS_PATTERN);
	});
});

test("identical letters pass from a record and fail when written as a literal", () => {
	const files = {
		"src/sample/data/cards.json": JSON.stringify([
			{ name: WORDS, line: WORDS },
		]),
		"src/sample/components/card.mjs": [
			'import cards from "../../data/cards.json" with {type: "json"};',
			"const [card] = cards;",
			`export const markup = \`<h2 title="\${card.name}">\${card.line}</h2><span>\${cards.length}</span>\`;`,
			"node.textContent = card.line; node.title = player.name;",
			'node.className = "card-title"; node.setAttribute("aria-labelledby", "card-title");',
			'// node.textContent = "A comment";',
		].join("\n"),
		"src/shared/components/card.css":
			'/* content: "comment"; */ .card::after { content: attr(data-heading); }',
	};

	runWithSources(files, ({ status, stdout }) => {
		assert.equal(status, 0, stdout);
		assert.match(stdout, INTERFACE_WORDS_0_FINDINGS_PATTERN);
	});
	files["src/sample/components/card.mjs"] +=
		`\nnode.textContent = ${JSON.stringify(WORDS)};`;
	runWithSources(files, ({ status, stdout }) => {
		assert.equal(status, 1, stdout);
		assert.match(stdout, UNREGISTERED_SERVICE_SELECTION_PATTERN);
		assert.match(stdout, EXPECTED_1_FINDING_BOUNDARY_PATTERN);
	});
});
