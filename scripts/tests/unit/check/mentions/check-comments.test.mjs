import assert from "node:assert/strict";
import { it } from "node:test";
import { runMentions } from "../../../../check/mentions/mentions.mjs";

import {
	readComments,
	readDiagnosticRanges,
	readScriptSourceComments,
} from "../../../../check/mentions/check-comments.mjs";
import { MENTIONS } from "../../../../check/mentions/settings.mjs";
import {
	buildTree,
	buildMentionInspector,
} from "../../../../shared/testing/fixtures/mention-values.mjs";
import {
	INERT_INLINE_NOTE,
	listScriptAttributes,
} from "../../../../shared/testing/fixtures/inline-script-values.mjs";

const listComments = (path, text) =>
	[...readComments(path, text, MENTIONS)].map((comment) => [
		comment[0],
		comment.index,
	]);

it("keeps the first script comment at the source offset after an interpreter line", () => {
	const text = "#!/usr/bin/env node\n// A source comment\nexport {};\n";

	assert.deepEqual(readScriptSourceComments("example.mjs", text), [
		{ 0: "// A source comment", index: text.indexOf("//") },
	]);
});

it("extracts a complete leading diagnostic and a continued message", () => {
	const text = 'warn("Missing name" + " in rule");\nconst prose = "A label";';

	assert.deepEqual(
		[...readDiagnosticRanges(text)].map((message) => message[0]),
		["Missing name", " in rule"],
	);
});

it("reads standalone CSS and Python comments without reading quoted markers", () => {
	const css = 'label::after { content: "/* literal */"; }\n/* A rule */';
	const python = 'label = "# literal"\n# A rule';

	assert.deepEqual(listComments("sample.css", css), [
		["/* A rule */", css.indexOf("/* A rule */")],
	]);
	assert.deepEqual(listComments("sample.py", python), [
		["# A rule", python.indexOf("# A rule")],
	]);
});

it("finds prohibited prose in a Python docstring and a diagnostic call", () => {
	const marker = ["TO", "DO"].join("");
	const result = buildMentionInspector(runMentions)({
		"src/soup/command.py": `"""Command documentation.
${marker}
"""
message = "${marker}"
`,
		"src/soup/command.mjs": `fault("${marker}");
writeOutputLine("${marker}");
const message = "${marker}";`,
	});

	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		`mentions: src/soup/command.mjs:1: an open task marker: ${marker}`,
		`mentions: src/soup/command.mjs:2: an open task marker: ${marker}`,
		`mentions: src/soup/command.py:2: an open task marker: ${marker}`,
		"mentions: 2 docs and code files read, 3 findings",
	]);
});

it("returns a template markup comment at its offset in a script", () => {
	const text = "\nconst snippet = `<p>Text</p><!-- A note -->`;";

	assert.deepEqual(listComments("sample.mjs", text), [
		["<!-- A note -->", text.indexOf("<!--")],
	]);
});

it("keeps SVG and HTML raw text boundaries when leaving a foreign object", () => {
	const text = [
		"<svg><foreignObject><title/>",
		"<script>// Text inside the title</script></title></foreignObject>",
		"<title/><script>// A script comment\n</script></svg>",
	].join("\n");

	assert.deepEqual(listComments("sample.html", text), [
		["// A script comment", text.indexOf("// A script comment")],
	]);
});

it("keeps a closing textarea tag from hiding a following script comment", () => {
	const text =
		"</textarea><script>// A script comment\n</script><textarea>Text</textarea>";

	assert.deepEqual(listComments("sample.html", text), [
		["// A script comment", text.indexOf("// A script comment")],
	]);
});

it("reads JSON annotations and bundle notes as decoded strings at their source offsets", () => {
	const schema = '{"description":"A \\"quoted\\" term","title":"A term"}';
	const bundle = '{"scripts":{"head":["A \\"quoted\\" term","Another note"]}}';

	assert.deepEqual(listComments("sample.schema.json", schema), [
		['A "quoted" term', schema.indexOf('"description"')],
	]);
	assert.deepEqual(listComments("src/site/build.json", bundle), [
		['A "quoted" term', bundle.indexOf('"A ')],
		["Another note", bundle.indexOf('"Another')],
	]);
	assert.deepEqual(listComments("sample.json", schema), []);
});

const inspectMentions = buildMentionInspector(runMentions);
const checkMarkup = (markup) =>
	inspectMentions({
		"src/soup/README.md": "A reference.\n",
		"src/soup/x.html": markup,
	});

const checkScriptLineComment = (markup, marker) => {
	const result = checkMarkup(markup);

	assert.deepEqual(result.lines, [
		`mentions: src/soup/x.html:2: an open task marker: // ${marker}`,
		"mentions: 2 docs and code files read, 1 finding",
	]);
	assert.equal(result.code, 1, result.stderr);
};

for (const [subject, fixture, reason] of [
	["a date", "2031-07-14", "a calendar date"],
	["a link", "https://example.org/reference", "a link in a script comment"],
	[
		"a path",
		"docs/development/commands.md",
		"a repository path in a script comment",
	],
]) {
	it(`finds ${subject} in a script comment and allows it in an ordinary string`, () => {
		const path = "scripts/example.mjs";
		const source = `const value = ${JSON.stringify(fixture)};\n`;
		const lawful = inspectMentions(
			buildTree({ [path]: source + "// The label accepts text/plain.\n" }),
		);

		assert.equal(lawful.code, 0, lawful.stderr || lawful.lines.join("\n"));
		assert.equal(
			lawful.last,
			"mentions: 3 docs and code files read, 0 findings",
		);

		const planted = inspectMentions(
			buildTree({ [path]: source + `// ${fixture}\n` }),
		);

		assert.equal(planted.code, 1, planted.stderr || planted.lines.join("\n"));
		assert.deepEqual(planted.lines, [
			`mentions: ${path}:2: ${reason}: // ${fixture}`,
			"mentions: 3 docs and code files read, 1 finding",
		]);
	});
}

for (const [opening, closing] of [
	["script", "script"],
	["SCRIPT", "SCRIPT"],
	["ScRiPt", "sCrIpT"],
]) {
	it(`reads a line comment inside <${opening}>`, () => {
		const marker = ["TO", "DO"].join("");

		checkScriptLineComment(
			`<${opening}>\n// ${marker}\n</${closing}>\n`,
			marker,
		);
	});
}

for (const [title, script] of [
	["<title/>", "script"],
	["<TiTlE />", "SCRIPT"],
	["<title>Illustration</title>", "script"],
]) {
	it(`reads the script comment after ${title} inside SVG`, () => {
		const marker = ["TO", "DO"].join("");

		checkScriptLineComment(
			`<svg>${title}</svg><${script}>\n// ${marker}\n</${script}>\n`,
			marker,
		);
	});
}

it("allows quoted comment delimiters inside an uppercase script element", () => {
	const marker = ["TO", "DO"].join("");
	const result = checkMarkup(
		`<SCRIPT>\nconst label = "// ${marker}";\n</SCRIPT>\n`,
	);

	assert.equal(result.code, 0, result.stderr);
	assert.deepEqual(result.lines, [
		"mentions: 2 docs and code files read, 0 findings",
	]);
});

it("ignores a script example in a textarea and reports the real script at its line", () => {
	const marker = ["TO", "DO"].join("");
	const result = checkMarkup(
		`<textarea><SCRIPT>\n// ${marker}\n</SCRIPT></textarea>\n<script>\n// ${marker}\n</script>\n`,
	);

	assert.deepEqual(result.lines, [
		`mentions: src/soup/x.html:5: an open task marker: // ${marker}`,
		"mentions: 2 docs and code files read, 1 finding",
	]);
	assert.equal(result.code, 1, result.stderr);
});

it("reads stylesheet block comments and leaves quoted delimiters alone", () => {
	const marker = ["TO", "DO"].join("");
	const result = checkMarkup(
		`<STYLE>\nlabel::after { content: "/* ${marker} */"; }\n/* ${marker} */\n</STYLE>\n`,
	);

	assert.deepEqual(result.lines, [
		`mentions: src/soup/x.html:3: an open task marker: /* ${marker} */`,
		"mentions: 2 docs and code files read, 1 finding",
	]);
	assert.equal(result.code, 1, result.stderr);
});

it("reads a work marker in a block comment and leaves quoted delimiters alone", () => {
	const marker = ["TO", "DO"].join("");
	const run = (comment) =>
		inspectMentions(
			buildTree({
				"src/soup/x.mjs": `\nconst label = "/* ${marker} */";\n/* ${comment} */\n`,
			}),
		);
	const planted = run(marker);

	assert.equal(planted.code, 1, planted.stderr);
	assert.deepEqual(planted.lines, [
		`mentions: src/soup/x.mjs:3: an open task marker: /* ${marker} */`,
		"mentions: 2 docs and code files read, 1 finding",
	]);

	const lawful = run("The label illustrates a block delimiter.");

	assert.equal(lawful.code, 0, lawful.stderr);
	assert.equal(lawful.last, "mentions: 2 docs and code files read, 0 findings");
});

const control = "src/cloudballoon/components/control.html";
const INLINE_TASK_MARKER = ["TO", "DO"].join("");
const INLINE_TASK_COMMENT = "// " + INLINE_TASK_MARKER;

it("source comments preserves the count beside an inert inline note", () => {
	const live =
		'<script type="  text/javascript  ">' + INLINE_TASK_COMMENT + "</script>";
	for (const firstLine of ["", INERT_INLINE_NOTE]) {
		const result = inspectMentions({ [control]: firstLine + "\n" + live });
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.match(result.last, /1 docs and code files read, 1 finding$/);
		assert.equal(result.lines.length, 2);
		assert.match(result.lines[0], /control[.]html:2: an open task marker:/);
	}
});

it("source comments applies its script type and src policy", () => {
	for (const { attributes } of listScriptAttributes()) {
		const result = inspectMentions({
			[control]:
				"\n<script" + attributes + ">" + INLINE_TASK_COMMENT + "</script>",
		});
		assert.equal(result.code, 1, attributes);
		assert.match(
			result.last,
			/1 docs and code files read, 1 finding$/,
			attributes,
		);
		assert.match(
			result.lines[0],
			/control[.]html:2: an open task marker:/,
			attributes,
		);
	}
});

it("source comments locate a task marker in the inert body", () => {
	const marker = ["TO", "DO"].join("");
	const result = inspectMentions({
		[control]: '<script type="text/plain">\n// ' + marker + "\n</script>",
	});

	assert.deepEqual(result.lines, [
		"mentions: " + control + ":2: an open task marker: // " + marker,
		"mentions: 1 docs and code files read, 1 finding",
	]);
	assert.equal(result.code, 1);
});
