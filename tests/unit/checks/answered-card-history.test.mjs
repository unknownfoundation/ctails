// The tree keeps retries and browser-managed history without a control to erase answered cards.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

const LOCALE = "src/cloudforest/locales/leave.json";
const HOOK = "src/cloudballoon/features/reset-answered.js";

describe("FR.16 answered card history", () => {
	after(removeTrees);

	const balloon = "src/cloudballoon/locales/leave.json";
	const check = (label) =>
		runCheck(
			"all",
			makeTree({
				[LOCALE]: { retry: "Retry missed" },
				[balloon]: { action: label },
			}),
			["--check=answered-card-history"],
		);

	it("N132 names the product that offers to erase history and keeps the other product’s retry", () => {
		const planted = check("Reset answer history");
		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) =>
				line.startsWith("answered-card-history: src/"),
			),
			[`answered-card-history: ${balloon}:2: answered-card history control`],
		);
		assert.ok(
			planted.lines.includes(
				"answered-card-history: 2 source files read, 1 finding",
			),
		);
	});

	it("N132 allows a quiz resume alongside a Forest retry", () => {
		const lawful = check("Resume quiz");
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"answered-card-history: 2 source files read, 0 findings",
			),
		);
	});

	it("detects an answered-history reset in both the locale and control hook", () => {
		const tree = makeTree({
			[LOCALE]: { reset: "Reset answered cards" },
			[HOOK]: 'const control = document.querySelector("[data-opens=clear]");',
		});
		const run = runCheck("answered-card-history", tree);
		assert.equal(run.code, 1);
		assert.match(run.last, /2 findings$/);
		assert.ok(run.lines.some((line) => line.includes(LOCALE)));
		assert.ok(run.lines.some((line) => line.includes(HOOK)));
	});

	it("allows retry and browser-managed clearing", () => {
		const tree = makeTree({
			[LOCALE]: { retry: "Retry missed" },
			[HOOK.replace("reset-answered", "history")]:
				"store.removeItem(answerKey);",
		});
		const run = runCheck("answered-card-history", tree);
		assert.equal(run.code, 0);
		assert.equal(
			run.last,
			"answered-card-history: 2 source files read, 0 findings",
		);
	});

	it("checks converted top-level entry scripts of both converted sites", () => {
		const paths = [
			"src/cloudsoup/start-page.mjs",
			"src/cloudsunset/register-page.mjs",
		];
		const root = makeTree({
			...Object.fromEntries(
				paths.map((path) => [path, "const clearAnswered = true;"]),
			),
			"src/cloudsoup/legacy.js": "const retry = true;",
		});
		const result = runCheck("answered-card-history", root);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			...paths.map(
				(path) =>
					`answered-card-history: ${path}:1: answered-card history control`,
			),
			"answered-card-history: 3 source files read, 2 findings",
		]);
	});
});
