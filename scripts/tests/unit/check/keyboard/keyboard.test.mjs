import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	findKeyboardStartupFinding,
	runKeyboard,
} from "../../../../check/keyboard/keyboard.mjs";
import {
	buildModuleValues,
	KEYBOARD,
	readFixtureScriptPaths,
} from "../../../../shared/testing/fixtures/browser-module-tree.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { buildCheckFixtureTree } from "../../../../shared/testing/fixtures/check-tree.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { buildFixtureKeyboardCompiler } from "../../../../shared/testing/fixtures/keyboard-module-values.mjs";

const ESCAPE_FAMILY_ACTION_CONFLICT_PATTERN =
	/"Escape" belongs to the family action "closeTopLayer", but the product maps it to "closeTopLayer"/;

const TRAILING_0_FINDINGS_PATTERN = /0 findings$/;

const EXPECTED_0_FINDINGS_PATTERN = /0 findings/;

const QUIZ_BIND_ORDER_ERROR_PATTERN =
	/bindKeyboard must follow initializeQuizPage exactly once/;

const ESCAPE_FAMILY_CLOSE_TOP_LAYER_CASE_INSENSITIVE_PATTERN =
	/Escape.*family.*closeTopLayer/i;

const EXPECTED_0_KEY_MAPS_READ_SCRIPT_PARTS_PATTERN =
	/0 key maps read, 0 script parts read/;

const REFUSAL_MUST_LEAVE_NO_KEY_BOUND_PATTERN =
	/refusal must leave no key bound/;

const QUIZ_BIND_ORDER_REFUSAL_PATTERN =
	/bindKeyboard must follow initializeQuizPage exactly once; refusal must leave no key bound/;

const TRAILING_2_FINDINGS_PATTERN = /2 findings$/;

const CORE_MISSING_IS_NOT_FUNCTION_PATTERN = /core\.missing is not a function/;

const inspectKeyboard = async (files, { args = [], root } = {}) => {
	const context = buildCheckValues(files, args[0]);
	const listParts = readFixtureScriptPaths(context);
	const compiler = buildFixtureKeyboardCompiler(context, listParts);
	const report = await runKeyboard(context, {
		readSettings: buildSettingsReader(context),
		listParts,
		readStartup: (input) =>
			root
				? findKeyboardStartupFinding({ ...input, root })
				: findKeyboardStartupFinding(input, compiler),
	});
	return { ...report, last: report.lines.at(-1) };
};

const inspectAggregateKeyboard = async (files) =>
	collectSingleCheck("keyboard", await inspectKeyboard(files));

const MANAGER = "src/shared/keyboard/keyboard.mjs";

const BALLOON_SOURCE_FOLDER = "src/cloudballoon";

const CORE = `${BALLOON_SOURCE_FOLDER}/adapters/page-elements.mjs`;

const ENTRY = `${BALLOON_SOURCE_FOLDER}/quiz-page.mjs`;

const BUILD = { scripts: { entry: ENTRY } };

const begin =
	"import { initializeQuizPage } from './adapters/page-elements.mjs'; import { bindKeyboard } from '../shared/keyboard/keyboard.mjs'; export function startPage() { if (!initializeQuizPage()) return; bindKeyboard(); }";

const buildCorePage = (body) =>
	"import { bindKeyAction } from '../../shared/keyboard/keyboard.mjs'; export function initializeQuizPage() { if (!main) return false; " +
	body +
	" return true; }";

const dispatcher =
	"export function bindKeyboard() {} export function bindKeyAction() {}";

const buildTree = (changes = {}) => ({
	"src/cloudballoon/build/config.mjs": BUILD,
	"src/shared/config/keyboard.json": {
		keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
	},
	[MANAGER]: dispatcher,
	[ENTRY]: begin,
	"src/cloudballoon/config/keyboard.json": { keys: [] },
	[CORE]: buildCorePage(""),
	...changes,
});

for (const [product, core] of [
	["cloudballoon", "adapters/page-elements.mjs"],
	["cloudforest", "adapters/board-page.mjs"],
	["cloudsoup", "adapters/reference-page.mjs"],
	["cloudsunset", "features/register/register.mjs"],
]) {
	it(`names the required startup module for ${product}`, async () => {
		const folder = `src/${product}`;
		const entry = `${folder}/start.mjs`;
		const result = await inspectKeyboard(
			{
				"src/shared/config/keyboard.json": {
					keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
				},
				[MANAGER]: dispatcher,
				[`${folder}/build/config.mjs`]: { scripts: { entry } },
				[`${folder}/config/keyboard.json`]: { keys: [] },
				[entry]:
					"import '../shared/keyboard/keyboard.mjs'; export function startPage() {}",
			},
			{ args: [product] },
		);
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			`keyboard: ${folder}: build/config.mjs lists no ${folder}/${core}`,
			`keyboard: 1 key maps read, 2 script parts read, 1 finding in ${product}`,
		]);
	});
}

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite registers independent keyboard cases.
describe("keyboard check", () => {
	it("refuses a family map that names no keys", async () => {
		const result = await inspectKeyboard(
			buildTree({
				"src/shared/config/keyboard.json": { keys: [] },
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.includes(
				"keyboard: src/shared/config/keyboard.mjs: no family keys",
			),
			result.lines.join("\n"),
		);
	});

	it("reports a product with a key map but no script to bind the family keys", async () => {
		const result = await inspectKeyboard(
			buildTree({
				"src/cloudballoon/build/config.mjs": {},
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.includes(
				"keyboard: src/cloudballoon: the family keys need a script",
			),
			result.lines.join("\n"),
		);
	});

	const handler = "bindKeyAction('find', () => 1);\n";
	const check = async (body) =>
		await inspectAggregateKeyboard(
			buildTree({
				"src/cloudballoon/config/keyboard.json": {
					keys: [{ keys: ["f"], action: "find" }],
				},
				"src/cloudballoon/adapters/unbundled.mjs": handler,
				[CORE]: buildCorePage(body),
			}),
		);

	it("requires the action handler in a listed bundle part even when a source outside the bundle has it", async () => {
		const planted = await check("");

		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) => line.startsWith("keyboard: src/")),
			[
				'keyboard: src/cloudballoon: the map\'s action "find" is said by no part (bindKeyAction)',
			],
		);
		assert.ok(
			planted.lines.includes(
				"keyboard: 1 key maps read, 3 script parts read, 1 finding",
			),
		);
	});

	it("accepts the action handler in a listed bundle part", async () => {
		const lawful = await check(handler);

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"keyboard: 1 key maps read, 3 script parts read, 0 findings",
			),
		);
	});

	it("ends green where a product with no keys of its own still reads the family map, naming the maps and parts read", async () => {
		const result = await inspectKeyboard(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"keyboard: 1 key maps read, 3 script parts read, 0 findings",
		);
	});

	it("ends red, naming a reason for each unit, on a tree with no key map and no part", async () => {
		const result = await inspectKeyboard({});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"keyboard: read no key maps: no site holds config/keyboard.mjs",
			),
		);
		assert.ok(
			result.lines.includes(
				"keyboard: read no script parts: no site lists a script part",
			),
		);
	});

	it("finds a part that listens to a key itself", async () => {
		const result = await inspectKeyboard(
			buildTree({
				[CORE]: buildCorePage("document.addEventListener('keydown', () => 1);"),
			}),
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				`keyboard: src/cloudballoon/adapters/page-elements.mjs: listens to keydown itself; a key goes through the site's map and ${MANAGER}`,
			),
		);
	});

	it("finds a key whose page the site's registry does not describe, and takes a key of no page as one of every page", async () => {
		const buildPageTree = (page) =>
			buildTree({
				[CORE]: buildCorePage(handler),
				"src/cloudballoon/page-registry.json": {
					pages: { "cloudballoon/index.html": { name: "Soup" } },
					states: [],
				},
				"src/cloudballoon/config/keyboard.json": {
					keys: [{ keys: ["f"], action: "find", ...(page ? { page } : {}) }],
					browser: [],
				},
			});
		const stray = await inspectKeyboard(
			buildPageTree("cloudballoon/nowhere.html"),
		);

		assert.ok(
			stray.lines.includes(
				'keyboard: src/cloudballoon: the key of "find" names the page cloudballoon/nowhere.html, which page-registry.mjs does not describe',
			),
			stray.lines.join("\n"),
		);
		assert.equal((await inspectKeyboard(buildPageTree(null))).code, 0);
		assert.equal(
			(await inspectKeyboard(buildPageTree("cloudballoon/index.html"))).code,
			0,
		);
	});

	it("requires the keyboard manager even when the product has no keys of its own", async () => {
		const result = await inspectKeyboard(
			buildTree({
				[ENTRY]:
					"import { initializeQuizPage } from './adapters/page-elements.mjs'; export function startPage() { if (!initializeQuizPage()) return; }",
				[CORE]: "export function initializeQuizPage() { return true; }",
			}),
		);

		assert.ok(
			result.lines.includes(
				`keyboard: src/cloudballoon: build/config.mjs lists no ${MANAGER}`,
			),
		);
	});
});

it("refuses an unmapped key action behind a forwarded initializer", async () => {
	const entry = "src/cloudsunset/app.mjs";
	const feature = "src/cloudsunset/features/register/register.mjs";
	const owner = "src/cloudsunset/features/register/managers/register-start.mjs";
	const check = (action) =>
		inspectKeyboard({
			"src/cloudsunset/build/config.mjs": { scripts: { entry } },
			"src/cloudsunset/config/keyboard.json": { keys: [] },
			"src/shared/config/keyboard.json": {
				keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
			},
			[MANAGER]: dispatcher,
			[entry]: `import { initializeRegister } from "./features/register/register.mjs";
				import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
				export function startPage() { initializeRegister(); bindKeyboard(); }`,
			[feature]: `import { initializeRegister } from "./managers/register-start.mjs";
				export { initializeRegister };`,
			[owner]: `import { bindKeyAction } from "../../../../shared/keyboard/keyboard.mjs";
				export function initializeRegister() { document.getElementById("when"); ${action} }`,
		});
	const lawful = await check("");
	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	const planted = await check('bindKeyAction("other", () => {});');
	assert.equal(planted.code, 1);
	assert.deepEqual(planted.lines, [
		`keyboard: ${owner}: says the action "other", which src/cloudsunset's map does not hold`,
		"keyboard: 1 key maps read, 4 script parts read, 1 finding",
	]);
});

describe("Family key reservations", () => {
	it("rejects a planted product action on a family key", async () => {
		const result = await inspectKeyboard(
			buildTree({
				"src/shared/config/keyboard.json": {
					keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
				},
				"src/cloudballoon/config/keyboard.json": {
					keys: [{ keys: ["Escape"], action: "find" }],
				},
			}),
		);

		assert.equal(result.code, 1);
		assert.match(
			result.lines.join("\n"),
			ESCAPE_FAMILY_CLOSE_TOP_LAYER_CASE_INSENSITIVE_PATTERN,
		);
	});

	it("keeps a family key reserved even if the product uses the same action name", async () => {
		const result = await inspectKeyboard(
			buildTree({
				"src/cloudballoon/config/keyboard.json": {
					keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
				},
			}),
		);
		assert.equal(result.code, 1);
		assert.match(
			result.lines.join("\n"),
			ESCAPE_FAMILY_ACTION_CONFLICT_PATTERN,
		);
	});
});

it("reports an absent product map before trying to start the keyboard", async () => {
	const { "src/cloudballoon/config/keyboard.json": _map, ...files } =
		buildTree();
	const result = await inspectKeyboard(files);
	assert.equal(result.code, 1);
	assert.ok(
		result.lines.includes(
			"keyboard: src/cloudballoon: no config/keyboard.mjs (a site with no key of its own holds an empty map)",
		),
	);
	assert.match(result.last, EXPECTED_0_KEY_MAPS_READ_SCRIPT_PARTS_PATTERN);
});

it("names an unknown page on a browser key by the key combination", async () => {
	const result = await inspectKeyboard(
		buildTree({
			"src/cloudballoon/config/keyboard.json": {
				keys: [],
				browser: [
					{ keys: ["Shift", "Tab"], page: "cloudballoon/missing.html" },
				],
			},
		}),
	);
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		'keyboard: src/cloudballoon: the key of "Shift Tab" names the page cloudballoon/missing.html, which page-registry.mjs does not describe',
		"keyboard: 1 key maps read, 3 script parts read, 1 finding",
	]);
});

it("refuses an entry that imports the dispatcher but not the core", async () => {
	for (const map of [
		{ keys: [{ keys: ["f"], action: "find" }], browser: [] },
		{ keys: [], browser: [{ keys: ["Tab"] }] },
	]) {
		const result = await inspectKeyboard(
			buildTree({
				"src/cloudballoon/config/keyboard.json": map,
				[ENTRY]:
					"import { bindKeyboard, bindKeyAction } from '../shared/keyboard/keyboard.mjs'; export function startPage() { bindKeyboard(); bindKeyAction('find', () => 1); }",
			}),
		);
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.ok(
			result.lines.includes(
				"keyboard: src/cloudballoon: build/config.mjs lists no src/cloudballoon/adapters/page-elements.mjs",
			),
		);
	}
});

it("permits an empty product map when its core and dispatcher are imported", async () => {
	const lawful = await inspectKeyboard(buildTree());

	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	assert.equal(
		lawful.last,
		"keyboard: 1 key maps read, 3 script parts read, 0 findings",
	);
});

it("a guarded quiz entry binds the family keyboard once and only after initialization", async () => {
	const core = "src/cloudballoon/adapters/page-elements.mjs";
	const entry = "src/cloudballoon/app.mjs";
	const buildInitializationTree = (calls) => ({
		"src/cloudballoon/build/config.mjs": {
			scripts: { entry, out: "cloudballoon/app.js" },
		},
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
		},
		"src/cloudballoon/config/keyboard.json": { keys: [] },
		[MANAGER]: "export function bindKeyboard() {}",
		[core]:
			"export function initializeQuizPage() { if (!main) return false; return true; }",
		[entry]:
			'import { initializeQuizPage } from "./adapters/page-elements.mjs"; import { bindKeyboard } from "../shared/keyboard/keyboard.mjs"; export async function startPage() { ' +
			calls +
			" }",
	});
	const good = await inspectKeyboard(
		buildInitializationTree(
			"if (!initializeQuizPage()) return; bindKeyboard();",
		),
	);

	assert.equal(good.code, 0, good.lines.join("\n"));
	assert.equal(
		good.last,
		"keyboard: 1 key maps read, 3 script parts read, 0 findings",
	);

	const reversed = await inspectKeyboard(
		buildInitializationTree(
			"bindKeyboard(); if (!initializeQuizPage()) return;",
		),
	);

	assert.equal(reversed.code, 1);
	assert.equal(
		reversed.last,
		"keyboard: 1 key maps read, 3 script parts read, 1 finding",
	);

	const guardedCall = await inspectKeyboard(
		buildInitializationTree(
			"if (!initializeQuizPage()) return bindKeyboard(); bindKeyboard();",
		),
	);

	assert.equal(guardedCall.code, 1);
	assert.equal(
		guardedCall.last,
		"keyboard: 1 key maps read, 3 script parts read, 1 finding",
	);
});

it("accepts a refusing Forest initializer guard but not a void Soup initializer guard", async () => {
	for (const [product, core, initializer, body, expected] of [
		[
			"cloudforest",
			"adapters/board-page.mjs",
			"initializeBoardPage",
			"if (!main) return false; return true;",
			0,
		],
		[
			"cloudsoup",
			"adapters/reference-page.mjs",
			"initializeReferencePage",
			"",
			1,
		],
	]) {
		const entry = `src/${product}/entry.mjs`;
		const root = {
			[`src/${product}/build/config.mjs`]: { scripts: { entry } },
			[`src/${product}/config/keyboard.json`]: { keys: [] },
			"src/shared/config/keyboard.json": {
				keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
			},
			[MANAGER]: "export function bindKeyboard() {}",
			[`src/${product}/${core}`]: `export function ${initializer}() {${body}}`,
			[entry]: `import { ${initializer} } from "./${core}"; import { bindKeyboard } from "../shared/keyboard/keyboard.mjs"; export function startPage() { if (!${initializer}()) return; bindKeyboard(); }`,
		};
		const result = await inspectKeyboard(root);
		assert.equal(result.code, expected, result.lines.join("\n"));
	}
});

it("counts a namespace registration and reports an action bound in two bundle parts", async () => {
	const map = { keys: [{ keys: ["f"], action: "find" }] };
	const core =
		'import * as keys from "../../shared/keyboard/keyboard.mjs"; export const available = true; export function initializeQuizPage() { if (!main) return false; keys.bindKeyAction("find", () => 1); keys.announce("Ready"); return true; }';
	const entry = begin.replace(
		"bindKeyboard }",
		"bindKeyboard, bindKeyAction }",
	);
	const read = async (withDuplicate) =>
		await inspectKeyboard(
			buildTree({
				"src/cloudballoon/config/keyboard.json": map,
				[CORE]: core,
				[MANAGER]: `${dispatcher} export function announce() {}`,
				[ENTRY]: withDuplicate
					? entry.replace(
							"bindKeyboard();",
							'bindKeyboard(); bindKeyAction("find", () => 2);',
						)
					: entry,
			}),
		);
	const lawful = await read(false);
	const duplicate = await read(true);

	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	assert.equal(duplicate.code, 1, duplicate.lines.join("\n"));
	assert.deepEqual(duplicate.lines, [
		'keyboard: src/cloudballoon: the action "find" is said by 2 parts (' +
			CORE +
			", " +
			ENTRY +
			")",
		"keyboard: 1 key maps read, 3 script parts read, 1 finding",
	]);
});

it("reports direct keyboard properties and calls and permits listeners owned by the shared keyboard", async () => {
	const bridge = "src/shared/keyboard/focus-ring.mjs";
	const result = await inspectKeyboard(
		buildTree({
			[ENTRY]: `import "../shared/keyboard/focus-ring.mjs";\n${begin}`,
			[CORE]: buildCorePage(
				'let state; state = "ready"; document.onkeyup = () => 1; addEventListener("keypress", () => 1); document.addEventListener("click", () => 1);',
			),
			[MANAGER]:
				dispatcher +
				" export const bindDispatcher = () => { document.onkeydown = () => 1; };",
			[bridge]:
				'export const bindFocus = () => document.addEventListener("keydown", () => 1);',
		}),
	);
	const message = `; a key goes through the site's map and ${MANAGER}`;

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(
		result.lines,
		[
			`keyboard: ${CORE}: listens to keypress itself${message}`,
			`keyboard: ${CORE}: listens to keyup itself${message}`,
			"keyboard: 1 key maps read, 4 script parts read, 2 findings",
		],
		result.stderr,
	);
});

for (const [label, body, problem] of [
	[
		"awaits a page object",
		"await window; if (String(window) !== '') throw new Error('page object missing'); if (!initializeQuizPage()) return; bindKeyboard();",
		false,
	],
	[
		"refuses a second initializer",
		"if (!initializeQuizPage()) return; bindKeyboard(); initializeQuizPage();",
		true,
	],
	[
		"refuses a second binding",
		"if (!initializeQuizPage()) return; bindKeyboard(); bindKeyboard();",
		true,
	],
	[
		"reports a failure on successful startup",
		"if (!initializeQuizPage()) return; bindKeyboard(); throw new Error('startup failed');",
		true,
	],
	[
		"reports an asynchronous error on refusal",
		"if (!initializeQuizPage()) { await Promise.resolve(); throw new Error('refusal failed'); } bindKeyboard();",
		true,
	],
]) {
	it(label, async () => {
		const result = await inspectKeyboard(
			buildTree({
				[ENTRY]: begin
					.replace("export function", "export async function")
					.replace("if (!initializeQuizPage()) return; bindKeyboard();", body),
			}),
		);

		assert.equal(result.code, Number(problem), result.lines.join("\n"));
		if (problem)
			assert.match(result.lines.join("\n"), QUIZ_BIND_ORDER_ERROR_PATTERN);
		else assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
	});
}

it("accepts a void initializer that refuses through the missing page element", async () => {
	const result = await inspectKeyboard(
		buildTree({
			[CORE]:
				'export function initializeQuizPage() { if (!main) { document.getElementById("prompt"); return; } }',
			[ENTRY]: begin.replace(
				"if (!initializeQuizPage()) return;",
				"initializeQuizPage();",
			),
		}),
	);

	assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
	assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
});

it("reports a keyboard listener installed only on refusal", async () => {
	const entry = begin.replace(
		"if (!initializeQuizPage()) return;",
		'if (!initializeQuizPage()) { window.addEventListener("keydown", () => 1); return; }',
	);
	const result = await inspectKeyboard(buildTree({ [ENTRY]: entry }));

	assert.equal(result.code, 1, result.stderr);
	assert.match(result.lines.join("\n"), QUIZ_BIND_ORDER_REFUSAL_PATTERN);
	assert.match(result.last, TRAILING_2_FINDINGS_PATTERN);
});

const startWithNamespaces = (calls) =>
	'import * as core from "./adapters/page-elements.mjs"; import * as keys from "../shared/keyboard/keyboard.mjs"; export function startPage() { if (!core.initializeQuizPage()) return; ' +
	calls +
	" }";

it("accepts real namespace core exports and refuses an unknown export", async () => {
	const core =
		buildCorePage("") +
		" export const { refresh } = { refresh: () => undefined }; export { refresh as redraw };";
	const read = async (calls) =>
		await inspectKeyboard(
			buildTree({
				[CORE]: core,
				[ENTRY]: startWithNamespaces(`keys.bindKeyboard(); ${calls}`),
			}),
		);
	const lawful = await read("core.refresh(); core.redraw();");
	const unknown = await read("core.missing();");

	assert.equal(lawful.code, 0, lawful.stderr || lawful.lines.join("\n"));
	assert.equal(unknown.code, 1, unknown.stderr);
	assert.match(unknown.lines.join("\n"), CORE_MISSING_IS_NOT_FUNCTION_PATTERN);
});

it("accepts a declared action registered before namespace binding", async () => {
	const result = await inspectKeyboard(
		buildTree({
			"src/cloudballoon/config/keyboard.json": {
				keys: [{ keys: ["f"], action: "find" }],
			},
			[CORE]: `${buildCorePage("")} export function refresh() {}`,
			[ENTRY]:
				'import { refresh } from "./adapters/page-elements.mjs"; ' +
				startWithNamespaces(
					'keys.bindKeyAction("find", () => 1); keys.bindKeyboard(); refresh();',
				),
		}),
	);

	assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
	assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
});

it("reports another shared callback before keyboard binding", async () => {
	const result = await inspectKeyboard(
		buildTree({
			[MANAGER]: `${dispatcher} export function announce() {}`,
			[ENTRY]:
				'import { announce } from "../shared/keyboard/keyboard.mjs"; ' +
				startWithNamespaces("announce(); keys.bindKeyboard();"),
		}),
	);

	assert.equal(result.code, 1, result.stderr);
	assert.match(result.lines.join("\n"), QUIZ_BIND_ORDER_ERROR_PATTERN);
});

it("keyboard reads the entry closure and diagnoses an independent listener", async () => {
	const clean = await inspectKeyboard(buildModuleValues(""));

	assert.equal(clean.code, 0, clean.stderr);
	assert.equal(
		clean.last,
		"keyboard: 1 key maps read, 4 script parts read, 0 findings",
	);

	const planted = await inspectKeyboard(
		buildModuleValues('document.addEventListener("keydown", () => {});'),
	);

	assert.equal(planted.code, 1);
	assert.ok(
		planted.lines.some((line) => line.includes("listens to keydown itself")),
	);
});

it("keyboard recognises the guarded initializer before a dispatcher call", async () => {
	const accepted = await inspectKeyboard(
		buildModuleValues(
			"",
			"if (!initializeRegister()) return; bindKeyboard(); bindFind();",
		),
	);

	assert.equal(accepted.code, 0, accepted.lines.join("\n"));

	const refused = await inspectKeyboard(
		buildModuleValues(
			"",
			"if (!initializeRegister()) return; bindFind(); bindKeyboard();",
		),
	);

	assert.equal(refused.code, 1, refused.lines.join("\n"));
});

it("keyboard observes a key registered by a feature on the refused startup path", async () => {
	const planted = buildModuleValues(
		"",
		"if (!initializeRegister()) return bindFind(); bindKeyboard(); bindFind();",
	);
	const result = await inspectKeyboard(planted);

	assert.equal(result.code, 1, result.lines.join("\n") + result.stderr);
	assert.ok(
		result.lines.some((line) =>
			line.includes("refusal must leave no key bound"),
		),
	);

	const lawful = await inspectKeyboard(
		buildModuleValues(
			"",
			"if (!initializeRegister()) return; bindKeyboard(); bindFind();",
		),
	);

	assert.equal(lawful.code, 0, lawful.lines.join("\n") + lawful.stderr);
});

for (const [behavior, calls, expected] of [
	["accepts the Soup initializer", "initializeReference(); bindKeyboard();", 0],
	[
		"refuses the unrelated initializer",
		"initializeRegister(); bindKeyboard();",
		1,
	],
	[
		"refuses binding before the core",
		"bindKeyboard(); initializeReference();",
		1,
	],
	[
		"refuses initializing the core twice",
		"initializeReference(); initializeReference(); bindKeyboard();",
		1,
	],
])
	it(`keyboard ${behavior}`, async () => {
		const soupSourceFolder = "src/cloudsoup/";
		const entry = `${soupSourceFolder}reference-entry.mjs`;
		const core = `${soupSourceFolder}adapters/reference-page.mjs`;
		const tree = {
			[`${soupSourceFolder}build/config.mjs`]: {
				scripts: { out: "cloudsoup/app.js", entry },
			},
			[`${soupSourceFolder}config/keyboard.json`]: { keys: [] },
			"src/shared/config/keyboard.json": {
				keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
			},
			[entry]:
				'import { initializeReference } from "./adapters/reference-page.mjs"; import { bindKeyboard } from "../shared/keyboard/keyboard.mjs"; function initializeRegister() {} export function startPage() { ' +
				calls +
				" }",
			[core]:
				'export function initializeReference() { document.getElementById("required"); }',
			[KEYBOARD]: "export function bindKeyboard() {}",
		};
		const result = await inspectKeyboard(tree);

		assert.equal(result.code, expected, result.lines.join("\n"));
		if (expected)
			assert.ok(
				result.lines.some((line) =>
					line.includes(
						"bindKeyboard must follow initializeReference exactly once",
					),
				),
			);
		else assert.match(result.last, EXPECTED_0_FINDINGS_PATTERN);
	});

const checkStart = async ({
	site: product,
	core,
	initialize,
	body,
	start,
	keys = [],
	coreImports = "",
}) => {
	const folder = `src/${product}/`;
	const entry = `${folder}entry.mjs`;
	const manager = "src/shared/keyboard/keyboard.mjs";
	const root = {
		[`${folder}build/config.mjs`]: { scripts: { entry } },
		[`${folder}config/keyboard.json`]: { keys },
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
		},
		[entry]: `import { ${initialize} } from './${core}'; import { bindKeyboard, bindKeyAction as registerKey } from '../shared/keyboard/keyboard.mjs'; import * as keyboard from '../shared/keyboard/keyboard.mjs'; function other() { return true; } export function startPage(settings) { ${start} }`,
		[folder + core]:
			`${coreImports} export function ${initialize}(settings) { ${body} }`,
		[manager]:
			"export function bindKeyboard() {} export function bindKeyAction() {}",
	};

	return { entry, result: await inspectKeyboard(root) };
};

for (const [product, core, initialize] of [
	["cloudballoon", "adapters/page-elements.mjs", "initializeQuizPage"],
	["cloudballoon", "adapters/page-elements.mjs", "writeQuizPageBindings"],
	["cloudforest", "adapters/board-page.mjs", "initializeBoardPage"],
	["cloudsoup", "adapters/reference-page.mjs", "initializeReferencePage"],
	["cloudsunset", "features/register/register.mjs", "initializeRegister"],
]) {
	for (const [behavior, start, code] of [
		["refuses an unguarded initializer", `${initialize}(); bindKeyboard();`, 1],
		[
			"refuses a guard after binding",
			`bindKeyboard(); if (!${initialize}()) return;`,
			1,
		],
		[
			"refuses a guard on another function",
			`if (!other()) return; ${initialize}(); bindKeyboard();`,
			1,
		],
		[
			"accepts a bare-return guard before binding",
			`if (!${initialize}()) return; bindKeyboard();`,
			0,
		],
		[
			"accepts a block-return guard before binding",
			`if (!${initialize}()) { return; } bindKeyboard();`,
			0,
		],
	])
		it(`${product} ${behavior}`, async () => {
			const { entry, result } = await checkStart({
				site: product,
				core,
				initialize,
				start,
				body: "if (!document.body) return false; return true;",
			});

			assert.equal(result.code, code, result.lines.join("\n") + result.stderr);
			if (code)
				assert.ok(
					result.lines.some(
						(line) => line.includes(`${entry}:`) && line.includes(initialize),
					),
					result.lines.join("\n"),
				);
			else assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
		});

	for (const [form, body, start, expected, diagnostic] of [
		[
			"computed refusal",
			"return Boolean(document.body);",
			`${initialize}(); bindKeyboard();`,
			1,
			initialize,
		],
		[
			"false refusal with a block",
			"return Boolean(document.body);",
			`if (!${initialize}()) { return; } bindKeyboard();`,
			0,
			"0 findings",
		],
		[
			"bare global listener",
			"return true;",
			'addEventListener("keydown", () => {});',
			1,
			"listens to keydown itself",
		],
		[
			"member global listener",
			"return true;",
			'window.addEventListener("keydown", () => {});',
			1,
			"listens to keydown itself",
		],
		[
			"namespace handler",
			"return true;",
			'keyboard.bindKeyAction("stray", () => {});',
			1,
			'says the action "stray"',
		],
		[
			"computed namespace handler",
			"return true;",
			'keyboard["bindKeyAction"]("stray", () => {});',
			1,
			'says the action "stray"',
		],
		[
			"named alias handler",
			"return true;",
			'registerKey("stray", () => {});',
			1,
			'says the action "stray"',
		],
	])
		it(`${product} ${form}`, async () => {
			const isAfterGuard = !form.includes("refusal");
			const { result } = await checkStart({
				site: product,
				core,
				initialize,
				body,
				start:
					(isAfterGuard
						? `if (!${initialize}()) return; bindKeyboard(); `
						: "") + start,
			});

			assert.equal(
				result.code,
				expected,
				result.lines.join("\n") + result.stderr,
			);
			assert.ok(
				result.lines.some((line) => line.includes(diagnostic)),
				result.lines.join("\n"),
			);
		});
}

for (const [product, core, initialize] of [
	["cloudsoup", "adapters/reference-page.mjs", "initializeReferencePage"],
	["cloudsoup", "adapters/reference-page.mjs", "buildReferencePageBindings"],
	["cloudsunset", "features/register/register.mjs", "initializeRegister"],
]) {
	for (const [start, expected] of [
		[`${initialize}(); bindKeyboard();`, 0],
		[
			`try { ${initialize}(); } catch { /* refused page */ } bindKeyboard();`,
			1,
		],
		[`bindKeyboard(); ${initialize}();`, 1],
	])
		it(`${product} has a void initializer: ${start}`, async () => {
			const { entry, result } = await checkStart({
				site: product,
				core,
				initialize,
				start,
				body: 'document.getElementById("required");',
			});

			assert.equal(
				result.code,
				expected,
				result.lines.join("\n") + result.stderr,
			);
			if (expected)
				assert.ok(
					result.lines.some(
						(line) => line.includes(entry) && line.includes(initialize),
					),
				);
		});
}

for (const [product, core, initialize, refusal] of [
	[
		"cloudballoon",
		"adapters/page-elements.mjs",
		"initializeQuizPage",
		"return Boolean(document.body);",
	],
	[
		"cloudforest",
		"adapters/board-page.mjs",
		"initializeBoardPage",
		"return Boolean(document.body);",
	],
	[
		"cloudsoup",
		"adapters/reference-page.mjs",
		"initializeReferencePage",
		'document.querySelector(".required");',
	],
	[
		"cloudsunset",
		"features/register/register.mjs",
		"initializeRegister",
		'document.getElementById("required");',
	],
])
	it(
		product +
			" observes registrations inside the real initializer with the actual family map",
		async () => {
			const hasReturnGuard = refusal.startsWith("return");
			const start = `${
				hasReturnGuard
					? `if (!${initialize}(settings)) return;`
					: `${initialize}(settings);`
			}bindKeyboard();`;
			const coreImports = `import { bindKeyAction } from '${"../".repeat(core.split("/").length)}shared/keyboard/keyboard.mjs';`;
			const keys = [{ keys: ["f"], action: "find" }];
			const { result } = await checkStart({
				site: product,
				core,
				initialize,
				body: `if (settings.familyBindings.length) bindKeyAction('find', () => {}); ${refusal}`,
				start,
				keys,
				coreImports,
			});

			assert.equal(result.code, 1, result.lines.join("\n") + result.stderr);
			assert.match(
				result.lines.join("\n"),
				REFUSAL_MUST_LEAVE_NO_KEY_BOUND_PATTERN,
			);
		},
	);

for (const [statement, expected] of [
	[
		"{ const keyboard = { bindKeyAction() {} }; keyboard.bindKeyAction('stray'); }",
		0,
	],
	["const EVENT = 'keydown'; document.addEventListener(EVENT, () => {});", 1],
	["const register = keyboard.bindKeyAction; register('stray', () => {});", 0],
])
	it(`keyboard static registration forms: ${statement}`, async () => {
		const { result } = await checkStart({
			site: "cloudforest",
			core: "adapters/board-page.mjs",
			initialize: "initializeBoardPage",
			body: "return Boolean(document.body);",
			start: `if (!initializeBoardPage()) return; bindKeyboard(); ${statement}`,
		});

		assert.equal(
			result.code,
			expected,
			result.lines.join("\n") + result.stderr,
		);
	});

it("observes a void initializer's no-script refusal and requires all key and callback binding to follow the guard", async () => {
	const core = `export let reviewState;
		export const NO_SCRIPT = "off";
		export function writeQuizPageBindings(settings) {
			reviewState = settings.reviewQuery.get(settings.params.script);
			if (reviewState === NO_SCRIPT) {
				document.documentElement.className = "script-not-ready";
				return;
			}
			document.getElementById("prompt");
		}`;
	const inspect = (startup) => {
		const files = buildTree({
			"src/cloudballoon/page-registry.json": {
				pages: {
					"cloudballoon/index.html": { params: { screen: {}, script: {} } },
				},
				states: [],
			},
			[CORE]: core,
			[ENTRY]: `import { writeQuizPageBindings, reviewState, NO_SCRIPT } from "./adapters/page-elements.mjs";
		import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
		export function startPage(settings) { writeQuizPageBindings(settings); ${startup} }`,
		});
		return inspectKeyboard(files, { root: buildCheckFixtureTree(files) });
	};
	const lawful = await inspect(
		"if (reviewState === NO_SCRIPT) return; bindKeyboard();",
	);
	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	for (const startup of [
		"bindKeyboard(); if (reviewState === NO_SCRIPT) return;",
		"window.addEventListener('resize', () => undefined); if (reviewState === NO_SCRIPT) return; bindKeyboard();",
		"bindKeyboard();",
	]) {
		const planted = await inspect(startup);
		assert.equal(planted.code, 1, planted.lines.join("\n"));
		assert.ok(
			planted.lines.some(
				(line) =>
					line.includes(ENTRY) &&
					line.includes("writeQuizPageBindings") &&
					line.includes("refusal must leave no key bound"),
			),
		);
	}
});
