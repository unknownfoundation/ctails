// Equivalent forms: literal and computed refusal; bare-return and block-return guard; named and namespace imports;
// named/aliased calls, and member or bare global key listeners. A default import of the manager cannot link: it has no default export.
// Site contracts: Balloon adapters/core.mjs:51,59 and Forest board-page.mjs:44,48 return booleans;
// The Soup and Sunset page adapters return void.
// Every product must stop before binding keys if its initializer can refuse.
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

after(removeTrees);

function checkStart({
	site,
	core,
	initialize,
	body,
	start,
	keys = [],
	coreImports = "",
}) {
	const folder = "src/" + site + "/";
	const entry = folder + "entry.mjs";
	const manager = "src/shared/interaction/keyboard.mjs";
	const root = makeTree({
		[folder + "pages/config.mjs"]: { scripts: { entry } },
		[folder + "config/keyboard.json"]: { keys },
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
		},
		[entry]: `import { ${initialize} } from './${core}'; import { bindKeyboard, onKey as registerKey } from '../shared/interaction/keyboard.mjs'; import * as keyboard from '../shared/interaction/keyboard.mjs'; function other() { return true; } export function startPage(settings) { ${start} }`,
		[folder + core]:
			`${coreImports} export function ${initialize}(settings) { ${body} }`,
		[manager]: "export function bindKeyboard() {} export function onKey() {}",
	});

	return { entry, result: runCheck("keyboard", root) };
}

for (const [site, core, initialize] of [
	["cloudballoon", "adapters/core.mjs", "initializeQuizPage"],
	["cloudforest", "board-page.mjs", "initializeBoardPage"],
	["cloudsoup", "adapters/reference-page.mjs", "initializeReferencePage"],
	["cloudsunset", "adapters/register-page.mjs", "initializeRegister"],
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
		it(`${site} ${behavior}`, () => {
			const { entry, result } = checkStart({
				site,
				core,
				initialize,
				start,
				body: "if (!document.body) return false; return true;",
			});
			assert.equal(result.code, code, result.lines.join("\n") + result.stderr);
			if (code)
				assert.ok(
					result.lines.some(
						(line) => line.includes(entry + ":") && line.includes(initialize),
					),
					result.lines.join("\n"),
				);
			else assert.match(result.last, /0 findings$/);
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
			'keyboard.onKey("stray", () => {});',
			1,
			'says the action "stray"',
		],
		[
			"computed namespace handler",
			"return true;",
			'keyboard["onKey"]("stray", () => {});',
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
		it(`${site} ${form}`, () => {
			const afterGuard = !form.includes("refusal");
			const { result } = checkStart({
				site,
				core,
				initialize,
				body,
				start:
					(afterGuard ? `if (!${initialize}()) return; bindKeyboard(); ` : "") +
					start,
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

for (const [site, core, initialize] of [
	["cloudsoup", "adapters/reference-page.mjs", "initializeReferencePage"],
	["cloudsunset", "adapters/register-page.mjs", "initializeRegister"],
]) {
	for (const [start, expected] of [
		[`${initialize}(); bindKeyboard();`, 0],
		[
			`try { ${initialize}(); } catch { /* refused page */ } bindKeyboard();`,
			1,
		],
		[`bindKeyboard(); ${initialize}();`, 1],
	])
		it(`${site} has a void initializer: ${start}`, () => {
			const { entry, result } = checkStart({
				site,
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

for (const [site, core, initialize, refusal] of [
	[
		"cloudballoon",
		"adapters/core.mjs",
		"initializeQuizPage",
		"return Boolean(document.body);",
	],
	[
		"cloudforest",
		"board-page.mjs",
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
		"adapters/register-page.mjs",
		"initializeRegister",
		'document.getElementById("required");',
	],
])
	it(
		site +
			" observes registrations inside the real initializer with the actual family map",
		() => {
			const guarded = refusal.startsWith("return");
			const start =
				(guarded
					? `if (!${initialize}(settings)) return;`
					: `${initialize}(settings);`) + "bindKeyboard();";
			const coreImports = `import { onKey } from '${core.includes("/") ? "../../" : "../"}shared/interaction/keyboard.mjs';`;
			const keys = [{ keys: ["f"], action: "find" }];
			const { result } = checkStart({
				site,
				core,
				initialize,
				body: `if (settings.familyBindings.length) onKey('find', () => {}); ${refusal}`,
				start,
				keys,
				coreImports,
			});
			assert.equal(result.code, 1, result.lines.join("\n") + result.stderr);
			assert.match(result.lines.join("\n"), /refusal must leave no key bound/);
		},
	);

for (const [statement, expected] of [
	["{ const keyboard = { onKey() {} }; keyboard.onKey('stray'); }", 0],
	["const EVENT = 'keydown'; document.addEventListener(EVENT, () => {});", 1],
	["const register = keyboard.onKey; register('stray', () => {});", 0],
])
	it("keyboard static registration forms: " + statement, () => {
		const { result } = checkStart({
			site: "cloudforest",
			core: "board-page.mjs",
			initialize: "initializeBoardPage",
			body: "return Boolean(document.body);",
			start: "if (!initializeBoardPage()) return; bindKeyboard(); " + statement,
		});
		assert.equal(
			result.code,
			expected,
			result.lines.join("\n") + result.stderr,
		);
	});
