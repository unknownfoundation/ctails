import assert from "node:assert/strict";
import { it } from "node:test";
import {
	checkAcceptanceRoutes,
	checkCommandReferences,
	checkInlineReaderInventory,
	checkToolingContract,
} from "../../../../check/tool-layout/check-tooling-contract.mjs";

const hook = "lefthook.yml";
const workflow = ".github/workflows/pages.yml";
const testsGuide = "docs/development/tests.md";
const guard = "scripts/shared/node/require-node-version.mjs";
const gatedEntries = [
	"scripts/run/gates/gates.mjs",
	"scripts/run/script-tests/script-tests.mjs",
	"scripts/build/product/product.mjs",
	"scripts/build/site/site.mjs",
	"scripts/build/fonts/fonts.mjs",
	"scripts/build/schema/schema.mjs",
	"scripts/build/wordmarks/wordmarks.mjs",
	"scripts/serve/local-server/local-server.mjs",
	"scripts/check/all/all.mjs",
];
const buildContract = () => ({
	manifest: {
		name: "example",
		version: "1.0.0",
		private: true,
		type: "module",
		engines: { node: "24.1.0" },
		scripts: {
			"run:mutation-tests":
				"node scripts/run/mutation-tests/mutation-tests.mjs",
			"test:scripts:integration":
				"node scripts/run/script-tests/script-tests.mjs integration",
			"test:scripts:unit":
				"node scripts/run/script-tests/script-tests.mjs unit",
		},
		devDependencies: {},
	},
	formatterExists: true,
	sources: new Map([
		[
			hook,
			[
				"pre-commit:",
				"  jobs:",
				"    - run: node_modules/.bin/biome check --write --staged --no-errors-on-unmatched --linter-enabled=false --assist-enabled=false",
				"      stage_fixed: true",
				"    - run: npm run check",
			].join("\n"),
		],
		[
			"docs/development/commands.md",
			[
				"## Release Version",
				"Use commit titles since the last raise.",
				"Run npm version <patch|minor|major> --no-git-tag-version before the commit hook.",
			].join("\n"),
		],
		[
			testsGuide,
			[
				"| `reports/checks/` | Check transcript. |",
				"| `reports/tests/` | Test transcript. |",
				"| `reports/acceptance/` | Acceptance transcript. |",
				"A new check in scripts/check/ is discovered by all.mjs. Add a plant and leave package.json alone.",
			].join("\n"),
		],
		[guard, 'const REQUIRED_NODE_MAJOR = "24";'],
		...gatedEntries.map((entry) => [
			entry,
			'import "../../shared/node/require-node-version.mjs";',
		]),
	]),
});

it("keeps the source scanner in the check group and visits each public site through browser acceptance", () => {
	const settings = "scripts/run/gates/settings.mjs";
	const browser = "tests/browser/shared/support/addresses/run.mjs";
	const input = {
		sources: new Map([
			[
				settings,
				[
					"export const SITE_GATES = {",
					'check: [{ name: "checks", args: ["scripts/check/all/all.mjs"] }],',
					'test: [{ name: "browser", args: ["scripts/run/site-acceptance/site-acceptance.mjs", "all"] }],',
					"};",
				].join("\n"),
			],
			[browser, "export const visit = async () => await runInterfaceWords();"],
		]),
		registered: ["interface-words"],
		routes: ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"].map(
			(product) => ({
				product,
				args: [
					"tests/browser/shared/support/addresses/run.mjs",
					product,
					"--list-all",
				],
				visits: [{ kind: "interface words", product }],
			}),
		),
	};
	assert.deepEqual(checkAcceptanceRoutes(input), []);
	input.routes[1].visits.length = 0;
	input.sources.set(browser, "export const visit = async () => true;");
	assert.deepEqual(checkAcceptanceRoutes(input), [
		`${browser}: await the interface-word visits in the address runner`,
		"scripts/run/site-acceptance/site-acceptance.mjs: no interface-word address plan for cloudballoon",
	]);
});

it("keeps the formatter, documented commands and exact runtime pin under the repository contract", () => {
	assert.deepEqual(checkToolingContract(buildContract()), []);
});

it("requires the manifest fields in order and the manual mutation command", () => {
	const contract = buildContract();
	const { name, ...fields } = contract.manifest;
	const { "run:mutation-tests": _mutation, ...scripts } = fields.scripts;
	contract.manifest = { ...fields, scripts, name };
	assert.deepEqual(checkToolingContract(contract), [
		"package.json: keep package fields in their declared order",
		"package.json: declare the manual mutation command",
	]);
});

for (const obligation of [
	"commit titles since the last raise",
	"commit hook",
	"npm version <patch|minor|major> --no-git-tag-version",
]) {
	it(`requires the release guide to say ${obligation}`, () => {
		const contract = buildContract();
		const guide = "docs/development/commands.md";
		contract.sources.set(
			guide,
			contract.sources.get(guide).replace(obligation, ""),
		);
		assert.deepEqual(checkToolingContract(contract), [
			`${guide}: document version increments and the commit hook`,
		]);
	});
}

it("requires documented entry points and reports an unresolved bare usage", () => {
	const stylesheet = "scripts/build/stylesheets/stylesheets.mjs";
	const table =
		"tests/unit/cloudforest/features/table/engine/layout/table-layout.test.mjs";
	const input = [
		{ path: stylesheet, source: "// Usage: <site>" },
		{ path: table, source: "// Usage: <site>" },
		{
			path: "scripts/check/example/example.mjs",
			source: ["// usage", " absent.mjs"].join(":"),
		},
	];
	assert.deepEqual(
		checkCommandReferences(input, () => false),
		[
			"scripts/check/example/example.mjs:1: missing command absent.mjs",
			"tests/browser/shared/support/addresses/run.mjs: missing command synopsis",
		],
	);
});

it("refuses a source check wired to the browser and a missing public acceptance plan", () => {
	const settings = "scripts/run/gates/settings.mjs";
	const browser = "tests/browser/shared/support/addresses/run.mjs";
	const input = {
		sources: new Map([
			[
				settings,
				'export const SITE_GATES = { check: [{ name: "checks", args: ["tests/browser/shared/support/addresses/run.mjs"] }], test: [{ name: "browser", args: ["scripts/run/site-acceptance/site-acceptance.mjs", "cloudsoup"] }] };',
			],
			[browser, "export const visit = async () => await runInterfaceWords();"],
		]),
		registered: ["interface-words"],
		routes: [],
	};
	assert.deepEqual(checkAcceptanceRoutes(input), [
		settings +
			": the check group must discover the interface-word source check",
		`${settings}: keep browser address visits in acceptance`,
		`${settings}: the browser gate must run acceptance for all public sites`,
		"scripts/run/site-acceptance/site-acceptance.mjs: no public site has an acceptance plan",
	]);
});

it("names an entry whose runtime guard is missing or only mentioned in a comment", () => {
	for (const entry of gatedEntries) {
		const contract = buildContract();
		contract.sources.set(
			entry,
			'// import "../../shared/node/require-node-version.mjs";',
		);
		assert.deepEqual(checkToolingContract(contract), [
			`${entry}: import the Node version guard before command work`,
		]);
	}
});

it("requires the exact pin for the guard’s major version", () => {
	for (const node of ["24", "^24.1.0", "23.1.0"]) {
		const contract = buildContract();
		contract.manifest.engines.node = node;
		assert.deepEqual(checkToolingContract(contract), [
			`package.json: pin the exact Node version required by ${guard}`,
		]);
	}
});

it("refuses removed restaging, a missing formatter and mutation in deployment automation", () => {
	const contract = buildContract();
	contract.sources.set(
		hook,
		contract.sources
			.get(hook)
			.replace("stage_fixed: true", "stage_fixed: false"),
	);
	contract.sources.set(workflow, "- run: npm run run:mutation-tests");
	contract.formatterExists = false;
	assert.deepEqual(checkToolingContract(contract), [
		`${hook}: format and restage before the check wall`,
		`${hook}: missing staged formatter node_modules/.bin/biome`,
		`${workflow}: keep mutation tests manual`,
	]);
});

it("names missing guide statements and unsupported package commands", () => {
	const contract = buildContract();
	contract.sources.delete(testsGuide);
	contract.sources.delete("docs/development/commands.md");
	contract.manifest.scripts["bad-tool"] = "node invalid.mjs";
	assert.deepEqual(checkToolingContract(contract), [
		"package.json: sort command names alphabetically",
		"package.json: bad-tool is not a supported command name",
		"docs/development/commands.md: document version increments and the commit hook",
		`${testsGuide}: give the transcript destination reports/checks`,
		`${testsGuide}: give the transcript destination reports/tests`,
		`${testsGuide}: give the transcript destination reports/acceptance`,
		`${testsGuide}: document check discovery, its plant and the package rule`,
	]);
});

it("reports a missing command in a real synopsis and leaves a unit fixture’s separate paths alone", () => {
	const commands = [
		"scripts/build/stylesheets/stylesheets.mjs",
		"tests/browser/shared/support/addresses/run.mjs",
		"tests/unit/cloudforest/features/table/engine/layout/table-layout.test.mjs",
	];
	const files = [
		...commands.map((path) => ({
			path,
			source: "// Usage: [--root=<folder>]",
		})),
		{
			path: "scripts/tests/unit/example.test.mjs",
			source: [
				'const fixture = "node scripts/build/isolated.mjs";',
				"// Run with node scripts/build/missing-command.mjs",
			].join("\n"),
		},
	];
	assert.deepEqual(
		checkCommandReferences(files, (path) => commands.includes(path)),
		[
			"scripts/tests/unit/example.test.mjs:2: missing command scripts/build/missing-command.mjs",
		],
	);
});

it("reports undeclared inline readers and declared readers missing from their files", () => {
	const path = "scripts/check/example/read-page.mjs";
	const source =
		'const readBody = (node) => node.name === "script" && readInlineScriptBody(node);';
	const expectedOwner = `${path}#readBody`;
	assert.deepEqual(
		checkInlineReaderInventory([{ path, source }], [expectedOwner]),
		[],
	);
	assert.deepEqual(
		checkInlineReaderInventory(
			[{ path, source: source.replace("readBody", "readMovedBody") }],
			[expectedOwner],
		),
		[
			`${expectedOwner}: inline script reader not found`,
			`${path}#readMovedBody: undeclared inline script reader`,
		],
	);
});
