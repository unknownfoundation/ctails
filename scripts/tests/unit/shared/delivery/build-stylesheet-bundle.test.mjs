import assert from "node:assert/strict";
import { it } from "node:test";
import { transformSync } from "esbuild";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import {
	buildStylesheetBundle,
	renderScreenStyles,
} from "../../../../shared/delivery/build-stylesheet-bundle.mjs";
import { buildStylesheetValues } from "../../../../shared/testing/fixtures/stylesheet-values.mjs";

const MEDIA_WIDTH_30_REM_NEWLINE_PANEL_SIZE_2_PATTERN =
	/@media \(width < 30rem\) \{\n\.panel \{\n--panel-size: 2rem/;

const WIDTH_VAR_PANEL_SIZE_PATTERN = /width: var\(--panel-size\)/;

const MEDIA_CONDITION_COMPACT_PATTERN = /@media \(--condition-compact\)/;

const MEDIA_WIDTH_30_REM_PANEL_2_PATTERN =
	/@media \(width < 30rem\) \{\.panel \{ width: 2rem/;

const CONDITION_COMPACT_PATTERN = /--condition-compact/;

const URL_DATA_IMAGE_SVG_XML_TEST_PATTERN = /url\(data:image\/svg\+xml,test\)/;

const HTTPS_EXAMPLE_TEST_MARK_SVG_PATTERN =
	/https:\/\/example\.test\/mark\.svg/;

const OUTSIDE_THE_CHECKED_STYLESHEET_SET_PATTERN =
	/outside the checked stylesheet set/;

const MEDIA_WIDTH_30_REM_PATTERN = /@media \(width < 30rem\) \{ a \{\} \}/;

const NO_OUTPUT_UNDEFINED_PATTERN = /No output|undefined/;

const LEADING_LAYER_DEMO_NEWLINE_PATTERN = /^@layer demo;\n@layer demo \{/;

const STYLESHEET_SOURCE_LEAK_PATTERN =
	/(?:shared-first|local-last)\.css|(?:src|packages|scripts)\/|\bbuild\.json\b/;

const CSS_FILE_SUFFIX_PATTERN = /\.css$/;

const application = "src/demo/styles/app.css";

const product = "demo";

const wrap = (values, bundle = BUNDLE_SETTINGS) =>
	buildStylesheetBundle(values.root, application, {
		layer: product,
		stylesheetOptions: { bundle, registerLayer: true },
		readInputs: values,
	});

it("joins stylesheet rules in order without source paths or file names", async () => {
	const { css, count } = await wrap(
		buildStylesheetValues({
			[application]:
				'@import "../../shared/shared-first.css";\n@import "../local-last.css";',
			"src/shared/shared-first.css": "/* Authored reason */\na { color: red; }",
			"src/demo/local-last.css": "b { color: blue; }",
		}),
	);
	assert.equal(count, 2);
	assert.deepEqual(css.match(/[ab] \{ color: (?:red|blue); \}/g), [
		"a { color: red; }",
		"b { color: blue; }",
	]);
	assert.match(css, LEADING_LAYER_DEMO_NEWLINE_PATTERN);
	assert.doesNotMatch(css, STYLESHEET_SOURCE_LEAK_PATTERN);
});

it("passes a formatter-wrapped scope to the CSS compiler without warnings", async () => {
	const scope =
		':root:is([data-screen-class="small-desktop"], [data-screen-class="desktop"])';
	const reference = `@scope (${scope}) { p { color: red; } }`;
	const warnings = [];
	const compile = (source) => {
		const result = transformSync(source, { loader: "css", minify: true });
		warnings.push(...result.warnings);
		return result.code;
	};
	const values = buildStylesheetValues(
		{
			[application]: '@import "./new-scope.css";',
			"src/demo/styles/new-scope.css": `@scope (\n\t${scope}\n) { p { color: red; } }`,
		},
		{ respond: compile },
	);
	const { css } = await wrap(values);
	assert.deepEqual(warnings, []);
	assert.equal(
		css,
		`@layer demo;\n@layer demo {\n${compile(reference).trimEnd()}\n}\n`,
	);
});

it("preserves scope text in comments and strings and unrelated whitespace", async () => {
	const authored = [
		"/*! Example: @scope (",
		"  :root) */",
		'p::before { content: "@scope (\\',
		'  :root)"; }',
		"@media (",
		"  width > 1px) { p { color: red; } }",
		"@scope (",
		"  /* scope comment */ :root) { p { color: red; } }",
		"@scope (:root) { p { color: blue; } }",
	].join("\n");
	const { css } = await wrap(
		buildStylesheetValues({
			[application]: '@import "./rule.css";',
			"src/demo/styles/rule.css": authored,
		}),
	);
	assert.equal(css, `@layer demo;\n@layer demo {\n${authored}\n}\n`);
});

it("moving and renaming a listed stylesheet and its motion preserves the delivered bytes", async () => {
	const render = async (path) =>
		wrap(
			buildStylesheetValues({
				[application]:
					'@import "../../../' +
					path +
					'";\n@import "../../../' +
					path.replace(CSS_FILE_SUFFIX_PATTERN, ".motion.css") +
					'";',
				[path]: "p { color: red; }",
				[path.replace(CSS_FILE_SUFFIX_PATTERN, ".motion.css")]:
					"p { transition: color 1s; }",
			}),
		);
	const reference = await render("packages/family/chip/chip.css");
	assert.deepEqual(reference.css.match(/color: red|transition: color 1s/g), [
		"color: red",
		"transition: color 1s",
	]);
	assert.deepEqual(await render("src/shared/badge/badge.css"), reference);
});

const query = "(width < 30rem)";

const queryFile = "src/shared/scale.tokens.json";

const queryTokens = {
	items: [
		{
			selector: ":root",
			tokens: [{ name: "--condition-compact", $value: query }],
		},
	],
};

it("resolves the same media token in token blocks and stylesheets", async () => {
	const { css } = await wrap(
		buildStylesheetValues({
			[application]: [
				'@import "../../shared/scale.tokens.json";',
				'@import "../../shared/site.tokens.json";',
				'@import "../../shared/panel.css";',
			].join("\n"),
			[queryFile]: queryTokens,
			"src/shared/site.tokens.json": {
				items: [
					{
						selector: ".panel",
						media: "(--condition-compact)",
						tokens: [{ name: "--panel-size", $value: "2rem" }],
					},
				],
			},
			"src/shared/panel.css":
				"@media (--condition-compact) {.panel { width: var(--panel-size); }}",
		}),
	);
	assert.match(css, MEDIA_WIDTH_30_REM_NEWLINE_PANEL_SIZE_2_PATTERN);
	assert.match(css, WIDTH_VAR_PANEL_SIZE_PATTERN);
	assert.doesNotMatch(css, MEDIA_CONDITION_COMPACT_PATTERN);
});

it("shares application media queries with a screen bundle without emitting the tokens again", async () => {
	const screen = "src/demo/styles/screen.css";
	const values = buildStylesheetValues({
		[application]: '@import "../../shared/scale.tokens.json";',
		[screen]: '@import "../../shared/panel.css";',
		[queryFile]: queryTokens,
		"src/shared/panel.css":
			"@media (--condition-compact) {.panel { width: 2rem; }}",
	});
	const [[name, css]] = await renderScreenStyles(
		{
			styles: { entry: application, layer: product },
			screenStyles: { "screen.css": screen },
			readInputs: values,
		},
		values.root,
		BUNDLE_SETTINGS,
	);
	assert.equal(name, "screen.css");
	assert.match(css, MEDIA_WIDTH_30_REM_PANEL_2_PATTERN);
	assert.doesNotMatch(css, CONDITION_COMPACT_PATTERN);
});

it("passes the stylesheet target and compiler policy and wraps the returned CSS in its layer", async () => {
	const values = buildStylesheetValues({
		[application]: '@import "./rule.css";',
		"src/demo/styles/rule.css": "a { user-select: none; }",
	});
	const modern = await wrap(values);
	const older = await wrap(values, {
		...BUNDLE_SETTINGS,
		target: "safari14",
		minify: !BUNDLE_SETTINGS.minify,
	});

	assert.deepEqual(
		values.requests.map(({ target, minify }) => ({ target, minify })),
		[
			{ target: BUNDLE_SETTINGS.target, minify: BUNDLE_SETTINGS.minify },
			{ target: "safari14", minify: !BUNDLE_SETTINGS.minify },
		],
	);
	for (const request of values.requests) {
		assert.equal(request.bundle, true);
		assert.equal(request.write, false);
		assert.equal(request.legalComments, "inline");
	}
	assert.deepEqual(older, modern);
	assert.equal(
		older.css,
		"@layer demo;\n@layer demo {\na { user-select: none; }\n}\n",
	);
});

for (const [label, authored, diagnostic] of [
	[
		"a rule in an entry",
		'@import "./rule.css"; p { color: red; }',
		/holds something other than a direct @import/,
	],
	[
		"the same import twice",
		'@import "./rule.css";\n@import "./rule.css";',
		/imports src\/demo\/styles\/rule\.css twice/,
	],
	[
		"an imported script",
		'@import "./setup.mjs";',
		/imports a non-stylesheet src\/demo\/styles\/setup\.mjs/,
	],
	["no imports", "/* No stylesheet entries */", /holds no imports/],
]) {
	it(`refuses ${label}`, async () => {
		const values = buildStylesheetValues({
			[application]: authored,
			"src/demo/styles/rule.css": "a { color: red; }",
			"src/demo/styles/setup.mjs": "export {};",
		});
		await assert.rejects(() => wrap(values), diagnostic);
		assert.deepEqual(values.requests, []);
	});
}

for (const [label, rule, diagnostic] of [
	["a nested import", '@import "./nested.css";', /rule\.css holds an @import/],
	[
		"a relative resource",
		"a { background: url(figure.svg); }",
		/holds a relative url\(figure\.svg\)/,
	],
	[
		"a query without an earlier definition",
		"@media (--condition-compact) { a {} }",
		/query --condition-compact, which no tokens file before it holds/,
	],
]) {
	it(`refuses ${label} before bundling`, async () => {
		const values = buildStylesheetValues({
			[application]: '@import "./rule.css";',
			"src/demo/styles/rule.css": rule,
		});
		await assert.rejects(() => wrap(values), diagnostic);
		assert.deepEqual(values.requests, []);
	});
}

it("allows literal data and remote URLs, and the loader refuses files outside the checked set", async () => {
	const value = buildStylesheetValues({
		[application]: '@import "./rule.css";',
		"src/demo/styles/rule.css":
			"a { background: url(data:image/svg+xml,test); } b { background: url('https://example.test/mark.svg'); }",
	});
	const result = await wrap(value);
	assert.match(result.css, URL_DATA_IMAGE_SVG_XML_TEST_PATTERN);
	assert.match(result.css, HTTPS_EXAMPLE_TEST_MARK_SVG_PATTERN);
	const [request] = value.requests;
	request.plugins[0].setup({
		onLoad(_options, load) {
			assert.throws(
				() => load({ path: `${value.root}/src/demo/forgotten.css` }),
				OUTSIDE_THE_CHECKED_STYLESHEET_SET_PATTERN,
			);
		},
	});
});

it("loads named conditions from a token record and skips both comment forms", async () => {
	const result = await wrap(
		buildStylesheetValues({
			[application]:
				'@import "./conditional.tokens.json";\n@import "./rule.css";',
			"src/demo/styles/conditional.tokens.json": {
				items: [
					{ $comment: "No output block" },
					{
						selector: ":root",
						tokens: [
							{ $comment: "No output declaration" },
							Object.fromEntries([
								["$conditions", "src/demo/styles/conditions.json"],
							]),
						],
					},
				],
			},
			"src/demo/styles/conditions.json": [
				{ name: "condition-compact", predicate: query },
			],
			"src/demo/styles/rule.css": "@media (--condition-compact) { a {} }",
		}),
	);
	assert.match(result.css, MEDIA_WIDTH_30_REM_PATTERN);
	assert.doesNotMatch(result.css, NO_OUTPUT_UNDEFINED_PATTERN);
});
