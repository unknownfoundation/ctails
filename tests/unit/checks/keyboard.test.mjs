// Unit tests of the keyboard check (scripts/check/keyboard.mjs), on made trees. Claims, from its header:
//   2. A tree with no key map and no script part ends red with the reason for each unit.
//   3. A part that listens to a key itself is a finding naming the manager.
//   4. A site whose map holds a key and whose pages/config.mjs lists no manager is a finding.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const MANAGER = "src/shared/interaction/keyboard.mjs";
const SITE = "src/cloudballoon";
const CORE = SITE + "/adapters/core.mjs";
const ENTRY = SITE + "/quiz-page.mjs";
const BUILD = { scripts: { entry: ENTRY } };
const begin =
	"import { initializeQuizPage } from './adapters/core.mjs'; import { bindKeyboard } from '../shared/interaction/keyboard.mjs'; export function startPage() { if (!initializeQuizPage()) return; bindKeyboard(); }";
const core = (body) =>
	"import { onKey } from '../../shared/interaction/keyboard.mjs'; export function initializeQuizPage() { if (!main) return false; " +
	body +
	" return true; }";
const dispatcher =
	"export function bindKeyboard() {} export function onKey() {}";
const tree = (changes = {}) =>
	makeTree({
		"src/cloudballoon/pages/config.mjs": BUILD,
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
		},
		[MANAGER]: dispatcher,
		[ENTRY]: begin,
		"src/cloudballoon/config/keyboard.json": { keys: [] },
		[CORE]: core(""),
		...changes,
	});

describe("keyboard check", () => {
	after(removeTrees);

	const handler = "onKey('find', () => 1);\n";
	const check = (body) =>
		runCheck(
			"all",
			tree({
				"src/cloudballoon/config/keyboard.json": {
					keys: [{ keys: ["f"], action: "find" }],
				},
				"src/cloudballoon/adapters/unbundled.mjs": handler,
				[CORE]: core(body),
			}),
			["--check=keyboard"],
		);

	it("N144 requires the action handler in a listed bundle part even when a source outside the bundle has it", () => {
		const planted = check("");
		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) => line.startsWith("keyboard: src/")),
			[
				'keyboard: src/cloudballoon: the map\'s action "find" is said by no part (onKey)',
			],
		);
		assert.ok(
			planted.lines.includes(
				"keyboard: 1 key maps read, 3 script parts read, 1 finding",
			),
		);
	});

	it("N144 accepts the action handler in a listed bundle part", () => {
		const lawful = check(handler);
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"keyboard: 1 key maps read, 3 script parts read, 0 findings",
			),
		);
	});

	it("ends green where a product with no keys of its own still reads the family map, naming the maps and parts read", () => {
		const result = runCheck("keyboard", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"keyboard: 1 key maps read, 3 script parts read, 0 findings",
		);
	});

	it("ends red, naming a reason for each unit, on a tree with no key map and no part", () => {
		const result = runCheck("keyboard", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"keyboard: read no key maps: no site holds consts/keyboard.json",
			),
		);
		assert.ok(
			result.lines.includes(
				"keyboard: read no script parts: no site lists a script part",
			),
		);
	});

	it("finds a part that listens to a key itself", () => {
		const result = runCheck(
			"keyboard",
			tree({ [CORE]: core("document.addEventListener('keydown', () => 1);") }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				`keyboard: src/cloudballoon/adapters/core.mjs: listens to keydown itself; a key goes through the site's map and ${MANAGER}`,
			),
		);
	});

	it("finds a key whose page the site's registry does not describe, and takes a key of no page as one of every page", () => {
		const made = (page) =>
			tree({
				[CORE]: core(handler),
				"src/cloudballoon/pages.json": {
					pages: { "cloudballoon/index.html": { name: "Soup" } },
					states: [],
				},
				"src/cloudballoon/config/keyboard.json": {
					keys: [{ keys: ["f"], action: "find", ...(page ? { page } : {}) }],
					browser: [],
				},
			});
		const stray = runCheck("keyboard", made("cloudballoon/nowhere.html"));
		assert.ok(
			stray.lines.includes(
				'keyboard: src/cloudballoon: the key of "find" names the page cloudballoon/nowhere.html, which pages.json does not describe',
			),
			stray.lines.join("\n"),
		);
		assert.equal(runCheck("keyboard", made(null)).code, 0);
		assert.equal(runCheck("keyboard", made("cloudballoon/index.html")).code, 0);
	});

	it("finds a map that holds a key where pages/config.mjs lists no manager", () => {
		const result = runCheck(
			"keyboard",
			tree({
				[ENTRY]:
					"import { initializeQuizPage } from './adapters/core.mjs'; export function startPage() { if (!initializeQuizPage()) return; }",
				[CORE]: "export function initializeQuizPage() { return true; }",
			}),
		);
		assert.ok(
			result.lines.includes(
				`keyboard: src/cloudballoon: pages/config.mjs lists no ${MANAGER}`,
			),
		);
	});
});

describe("Family key reservations", () => {
	after(removeTrees);

	it("FR.27 rejects a planted product action on a family key", () => {
		const result = runCheck(
			"keyboard",
			tree({
				"src/shared/config/keyboard.json": {
					keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
				},
				"src/cloudballoon/config/keyboard.json": {
					keys: [{ keys: ["Escape"], action: "find" }],
				},
			}),
		);
		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), /Escape.*family.*closeTopLayer/i);
	});
});

it("refuses an entry that imports the dispatcher but not the core", () => {
	for (const map of [
		{ keys: [{ keys: ["f"], action: "find" }], browser: [] },
		{ keys: [], browser: [{ keys: ["Tab"] }] },
	]) {
		const result = runCheck(
			"keyboard",
			tree({
				"src/cloudballoon/config/keyboard.json": map,
				[ENTRY]:
					"import { bindKeyboard, onKey } from '../shared/interaction/keyboard.mjs'; export function startPage() { bindKeyboard(); onKey('find', () => 1); }",
			}),
		);
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.ok(
			result.lines.includes(
				"keyboard: src/cloudballoon: pages/config.mjs lists no src/cloudballoon/adapters/core.mjs",
			),
		);
	}
});

it("permits an empty product map when its core and dispatcher are imported", () => {
	const lawful = runCheck("keyboard", tree());
	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	assert.equal(
		lawful.last,
		"keyboard: 1 key maps read, 3 script parts read, 0 findings",
	);
});

it("a guarded quiz entry binds the family keyboard once and only after initialization", (t) => {
	t.after(removeTrees);
	const core = "src/cloudballoon/adapters/core.mjs";
	const entry = "src/cloudballoon/app.mjs";
	const tree = (calls) =>
		makeTree({
			"src/cloudballoon/pages/config.mjs": {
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
				'import { initializeQuizPage } from "./adapters/core.mjs"; import { bindKeyboard } from "../shared/interaction/keyboard.mjs"; export async function startPage() { ' +
				calls +
				" }",
		});
	const good = runCheck(
		"keyboard",
		tree("if (!initializeQuizPage()) return; bindKeyboard();"),
	);
	assert.equal(good.code, 0, good.lines.join("\n"));
	assert.equal(
		good.last,
		"keyboard: 1 key maps read, 3 script parts read, 0 findings",
	);
	const reversed = runCheck(
		"keyboard",
		tree("bindKeyboard(); if (!initializeQuizPage()) return;"),
	);
	assert.equal(reversed.code, 1);
	assert.equal(
		reversed.last,
		"keyboard: 1 key maps read, 3 script parts read, 1 finding",
	);
	const guardedCall = runCheck(
		"keyboard",
		tree("if (!initializeQuizPage()) return bindKeyboard(); bindKeyboard();"),
	);
	assert.equal(guardedCall.code, 1);
	assert.equal(
		guardedCall.last,
		"keyboard: 1 key maps read, 3 script parts read, 1 finding",
	);
});

it("accepts a refusing Forest initializer guard but not a void Soup initializer guard", (t) => {
	t.after(removeTrees);
	for (const [site, core, initializer, body, expected] of [
		[
			"cloudforest",
			"board-page.mjs",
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
		const entry = "src/" + site + "/entry.mjs";
		const root = makeTree({
			["src/" + site + "/pages/config.mjs"]: { scripts: { entry } },
			["src/" + site + "/config/keyboard.json"]: { keys: [] },
			"src/shared/config/keyboard.json": {
				keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
			},
			[MANAGER]: "export function bindKeyboard() {}",
			["src/" + site + "/" + core]:
				"export function " + initializer + "() {" + body + "}",
			[entry]: `import { ${initializer} } from "./${core}"; import { bindKeyboard } from "../shared/interaction/keyboard.mjs"; export function startPage() { if (!${initializer}()) return; bindKeyboard(); }`,
		});
		const result = runCheck("keyboard", root);
		assert.equal(result.code, expected, result.lines.join("\n"));
	}
});
