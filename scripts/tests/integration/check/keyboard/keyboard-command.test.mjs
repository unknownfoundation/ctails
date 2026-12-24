import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

it("reports a keyboard finding through the process exit and summary", (t) => {
	t.after(stopFixtureTrees);
	const entry = "src/cloudballoon/quiz-page.mjs";
	const root = buildCheckFixtureTree({
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
		},
		"src/shared/keyboard/keyboard.mjs": "export function bindKeyboard() {}",
		"src/cloudballoon/config/keyboard.json": { keys: [] },
		"src/cloudballoon/build/config.mjs": { scripts: { entry } },
		"src/cloudballoon/adapters/page-elements.mjs":
			"export function initializeQuizPage() { if (!main) return false; return true; }",
		[entry]:
			"import { initializeQuizPage } from './adapters/page-elements.mjs'; import { bindKeyboard } from '../shared/keyboard/keyboard.mjs'; export function startPage() { if (!initializeQuizPage()) bindKeyboard(); }",
	});
	const result = runCheck("keyboard", root, { args: ["cloudballoon"] });
	assert.equal(result.code, 1, result.stderr || result.lines.join("\n"));
	assert.equal(
		result.last,
		"keyboard: 1 key maps read, 3 script parts read, 1 finding in cloudballoon",
	);
});

it("accepts a const arrow initializer and checks its refusal before binding keys", (t) => {
	t.after(stopFixtureTrees);
	const entry = "src/cloudballoon/quiz-page.mjs";
	const root = buildCheckFixtureTree({
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
		},
		"src/shared/keyboard/keyboard.mjs": "export const bindKeyboard = () => {};",
		"src/cloudballoon/config/keyboard.json": { keys: [] },
		"src/cloudballoon/build/config.mjs": { scripts: { entry } },
		"src/cloudballoon/adapters/page-elements.mjs":
			"export const initializeQuizPage = () => Boolean(document.querySelector('main'));",
		[entry]:
			"import { initializeQuizPage } from './adapters/page-elements.mjs'; import { bindKeyboard } from '../shared/keyboard/keyboard.mjs'; export const startPage = () => { if (!initializeQuizPage()) return; bindKeyboard(); };",
	});
	const result = runCheck("keyboard", root, { args: ["cloudballoon"] });
	assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
	assert.equal(
		result.last,
		"keyboard: 1 key maps read, 3 script parts read, 0 findings in cloudballoon",
	);
});
