import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCheckSummary } from "../../../../shared/repository/command-metadata.mjs";
import {
	prepareInterfaceSources,
	formatSourceReceipt,
} from "./fixtures/interface-sources.mjs";
import { readInterfaceSourceFindings } from "../../../../check/interface-words/read-source-words.mjs";

const SEVEN_WORD_FINDINGS_PATTERN =
	/^interface-words:.*7 findings, 2 source files$/m;

const NOTICE_HTML_1_TITLE_RETURN_TO_CARDS_PATTERN =
	/notice\.html:1: title "Return to cards"/;

const ONE_SOURCE_WORD_FINDING_PATTERN =
	/^interface-words:.*1 finding, 2 source files$/m;

const EXPECTED_1_FINDING_BOUNDARY_PATTERN = /1 finding\b/;

const INTERFACE_WORDS_0_FINDINGS_PATTERN = /interface-words: .*0 findings/;

const EXPECTED_2_FINDINGS_BOUNDARY_PATTERN = /2 findings\b/;

const UNREGISTERED_NOTICE_TEXT_PATTERN =
	/notice\.html:2: markup text "Continue here"/;

const WORD_SOURCE_FINDING_SUMMARY_PATTERN =
	/^interface-words: 1 shared sources read, 1 site sources read, 1 build sources read, 1 finding, 2 source files$/m;

const runWithSources = (files, examine) => {
	const { sharedSources, productSources, buildSources } =
		prepareInterfaceSources(files);
	const sources = [...sharedSources, ...productSources, ...buildSources];
	const findings = readInterfaceSourceFindings(sources);
	const report = formatCheckSummary("interface-words", findings, {
		reads: [
			[sharedSources.length, "shared sources"],
			[productSources.length, "site sources"],
			[buildSources.length, "build sources"],
		],
		reportOptions: {
			sourceFiles: sharedSources.length + productSources.length,
		},
	});
	examine(formatSourceReceipt(report));
};

const readerScript = "src/shared/components/card.mjs";

const readerMarkup = "src/sample/components/card.html";

const readerStyle = "src/sample/components/card.css";

test("reads social descriptions and titles but leaves image metadata and numeric labels alone", () => {
	assert.deepEqual(
		readInterfaceSourceFindings([
			{
				file: readerMarkup,
				text: [
					'<meta property="og:title" content="Reader title">',
					'<meta name="twitter:description" content="Reader description">',
					'<meta property="og:image" content="https://example.test/card.png">',
					'<button aria-label="+ 4">64 +</button>',
				].join("\n"),
			},
		]),
		[
			`${readerMarkup}:1: content "Reader title"`,
			`${readerMarkup}:2: content "Reader description"`,
		],
	);
});

test("resolves joined markup and a parenthesized label while excluding CSS URLs", () => {
	assert.deepEqual(
		readInterfaceSourceFindings([
			{
				file: readerScript,
				text: [
					`node.innerHTML = "<button>" + "Reader text" + "</button>";`,
					`node.textContent = ("Parenthesized label");`,
				].join("\n"),
			},
			{
				file: readerMarkup,
				text: `<span style="content: url('icon-with-words.svg') 'Visible label';"></span>`,
			},
		]),
		[
			`${readerScript}:1: markup text "Reader text"`,
			`${readerScript}:2: textContent "Parenthesized label"`,
			`${readerMarkup}:1: CSS content "Visible label"`,
		],
	);
});

for (const attribute of ["type", "TYPE"]) {
	test(`finds reflected input.type from a grouped declaration through attr(${attribute})`, () => {
		runWithSources(
			{
				[readerScript]: [
					'const label = document.createElement("label"),',
					'      input = document.createElement("input"),',
					'      number = document.createElement("span");',
					'input.type = "radio";',
					'input.Type = "Internal type";',
					'input.caption = "Internal label";',
				].join("\n"),
				[readerMarkup]: "<input>",
				[readerStyle]: `input::after { content: attr(${attribute}) attr(caption); }`,
			},
			({ status, stdout }) => {
				assert.ok(
					stdout
						.split("\n")
						.includes(`interface-words: ${readerScript}:4: type "radio"`),
					stdout,
				);
				assert.match(stdout, EXPECTED_1_FINDING_BOUNDARY_PATTERN);
				assert.equal(status, 1, stdout);
			},
		);
	});
}

for (const [property, value] of [
	["type", "button"],
	["name", "Card selection"],
	["value", "Continue"],
]) {
	for (const attribute of [property, property.toUpperCase()]) {
		test(`finds reflected button.${property} displayed by CSS attr(${attribute})`, () => {
			const otherCase = property[0].toUpperCase() + property.slice(1);

			runWithSources(
				{
					[readerScript]: [
						'const button = document.createElement("button");',
						`button.${property} = "${value}";`,
						`button.${otherCase} = "Internal name";`,
						'button.caption = "Internal label";',
					].join("\n"),
					[readerMarkup]: "<button></button>",
					[readerStyle]: `button::after { content: attr(${attribute}) attr(caption); }`,
				},
				({ status, stdout }) => {
					const prefix = `interface-words: ${readerScript}:`;

					assert.deepEqual(
						stdout.split("\n").filter((line) => line.startsWith(prefix)),
						[`${prefix}2: ${property} "${value}"`],
						stdout,
					);
					assert.match(stdout, EXPECTED_1_FINDING_BOUNDARY_PATTERN);
					assert.equal(status, 1, stdout);
				},
			);
		});
	}
}

for (const [property, name, value] of [
	["id", "id", "Forest"],
	["className", "class", "Forest card"],
]) {
	for (const cssName of [name, name.toUpperCase()]) {
		test(`finds reflected ${property} words displayed by CSS attr(${cssName})`, () => {
			const otherCase = property[0].toUpperCase() + property.slice(1);

			runWithSources(
				{
					[readerScript]: [
						`node.${property} = "${value}";`,
						`node.${otherCase} = "Internal name";`,
						'node["data-caption"] = "Internal label";',
					].join("\n"),
					[readerMarkup]: "<span></span>",
					[readerStyle]: `span::after { content: attr(${cssName}) attr(data-caption); }`,
				},
				({ status, stdout }) => {
					const prefix = `interface-words: ${readerScript}:`;
					const findings = stdout
						.split("\n")
						.filter((line) => line.startsWith(prefix));
					assert.deepEqual(
						findings,
						[`${prefix}1: ${property} "${value}"`],
						stdout,
					);
					assert.match(stdout, EXPECTED_1_FINDING_BOUNDARY_PATTERN);
					assert.equal(status, 1, stdout);
				},
			);
		});
	}
}

for (const attribute of [
	"aria-label",
	"ArIa-LaBeL",
	"TITLE",
	"ALT",
	"PlaceHolder",
]) {
	test(`finds reader words set through the HTML attribute ${attribute}`, () => {
		runWithSources(
			{
				[readerScript]: [
					`node.setAttribute("${attribute}", words.label);`,
					`node.setAttribute("${attribute}", "Open card");`,
				].join("\n"),
				[readerMarkup]: "<span></span>",
			},
			({ status, stdout }) => {
				const prefix = `interface-words: ${readerScript}:2: `;
				const line = stdout.split("\n").find((text) => text.startsWith(prefix));
				assert.equal(
					line,
					`${prefix}${attribute.toLowerCase()} "Open card"`,
					stdout,
				);
				assert.match(stdout, EXPECTED_1_FINDING_BOUNDARY_PATTERN);
				assert.equal(status, 1, stdout);
			},
		);
	});
}

for (const [cssName, markupName] of [
	["data-caption", "DATA-CAPTION"],
	["DaTa-CaPtIoN", "data-caption"],
]) {
	test(`finds words in ${markupName} displayed by CSS attr(${cssName})`, () => {
		runWithSources(
			{
				[readerScript]: "node.className = 'card';",
				[readerMarkup]: `<span ${markupName}="Open card" data-key="Technical label"></span>`,
				[readerStyle]: `span::after { content: attr(${cssName}); }`,
			},
			({ status, stdout }) => {
				assert.ok(
					stdout.includes(
						`interface-words: ${readerMarkup}:1: data-caption "Open card"`,
					),
					stdout,
				);
				assert.match(stdout, EXPECTED_1_FINDING_BOUNDARY_PATTERN);
				assert.equal(status, 1, stdout);
			},
		);
	});
}

test("keeps JavaScript reader properties and methods case-sensitive", () => {
	runWithSources(
		{
			[readerScript]: [
				'node.Title = "Technical label";',
				'node.SetAttribute("title", "Technical label");',
				'node.setAttribute("data-key", "Technical label");',
				'node.setAttribute("TITLE", words.label);',
			].join("\n"),
			[readerMarkup]: "<span></span>",
		},
		({ status, stdout }) => {
			assert.equal(status, 0, stdout);
			assert.match(stdout, INTERFACE_WORDS_0_FINDINGS_PATTERN);
		},
	);
});

for (const attribute of ["data-caption", "DATA-CAPTION"]) {
	test(`distinguishes ordinary properties from reader attributes named by attr(${attribute})`, () => {
		runWithSources(
			{
				[readerScript]: [
					'node["data-caption"] = "Internal label";',
					'node.setAttribute("DATA-CAPTION", "Shown caption");',
					'node.title = "Layer details";',
					'node.Title = "Internal title";',
				].join("\n"),
				[readerMarkup]: "<span></span>",
				[readerStyle]: `span::after { content: attr(${attribute}); }`,
			},
			({ status, stdout }) => {
				const findings = stdout
					.split("\n")
					.filter((line) =>
						line.startsWith(`interface-words: ${readerScript}:`),
					);

				assert.deepEqual(
					findings,
					[
						`interface-words: ${readerScript}:2: data-caption "Shown caption"`,
						`interface-words: ${readerScript}:3: title "Layer details"`,
					],
					stdout,
				);
				assert.match(stdout, EXPECTED_2_FINDINGS_BOUNDARY_PATTERN);
				assert.equal(status, 1, stdout);
			},
		);
	});
}

test("a non-executable script data block preserves the button finding and terminal count", () => {
	runWithSources(
		{
			"scripts/build/sample.mjs": "export const count = 1;",
			"src/shared/features/control.mjs": "export const total = 2;",
			"src/sample/components/notice.html": [
				'<script type="text/plain">A reader\'s note</script>',
				"<button>Continue here</button>",
			].join("\n"),
		},
		({ status, stdout }) => {
			assert.equal(status, 1, stdout);
			assert.match(stdout, UNREGISTERED_NOTICE_TEXT_PATTERN);
			assert.match(stdout, WORD_SOURCE_FINDING_SUMMARY_PATTERN);
		},
	);
});

test("scripts supply interface words unless the type contains lowercase json", () => {
	runWithSources(
		{
			"src/shared/features/control.mjs": "export const total = 2;",
			"src/sample/components/scripts.html": [
				"<script>node.title = 'Classic inline label';</script>",
				"<script type=\"MODULE\">node.title = 'Module inline label';</script>",
				"<script type=\"text/javascript\">node.title = 'JavaScript text label';</script>",
				"<script type=\"application/javascript\">node.title = 'JavaScript application label';</script>",
				"<script type=\"TeXt/EcMaScRiPt\">node.title = 'ECMAScript text label';</script>",
				"<script type=\"application/ecmascript\">node.title = 'ECMAScript application label';</script>",
				"<script type=\"text/plain\">node.title = 'Plain data label';</script>",
				'<script type="application/json">{"title": "JSON data label"}</script>',
				'<script type="importmap">{"imports": {}}</script>',
			].join("\n"),
		},
		({ status, stdout }) => {
			assert.equal(status, 1, stdout);
			assert.deepEqual(
				[...stdout.matchAll(/^interface-words: .*: title "(.+)"$/gm)].map(
					([, label]) => label,
				),
				[
					"Classic inline label",
					"ECMAScript application label",
					"ECMAScript text label",
					"JavaScript application label",
					"JavaScript text label",
					"Module inline label",
					"Plain data label",
				],
			);
			assert.match(stdout, SEVEN_WORD_FINDINGS_PATTERN);
		},
	);
});

test("a space-padded executable script type supplies its title finding", () => {
	runWithSources(
		{
			"src/shared/features/control.mjs": "export const total = 2;",
			"src/sample/components/notice.html":
				'<script type="  text/javascript  ">node.title = "Return to cards";</script>',
		},
		({ status, stdout }) => {
			assert.equal(status, 1, stdout);
			assert.match(stdout, NOTICE_HTML_1_TITLE_RETURN_TO_CARDS_PATTERN);
			assert.match(stdout, ONE_SOURCE_WORD_FINDING_PATTERN);
		},
	);
});
