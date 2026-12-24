// The tree keeps retries and browser-managed history without a control to erase answered cards.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runAnsweredCardHistory } from "../../../../check/answered-card-history/answered-card-history.mjs";

import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const TRAILING_2_FINDINGS_PATTERN = /2 findings$/;

const inspectHistory = (files) => {
	const context = buildCheckValues(files);
	const report = runAnsweredCardHistory(context, context.sources);
	return { ...report, last: report.lines.at(-1) };
};

const LOCALE = "src/cloudforest/locales/leave.mjs";
const HOOK = "src/cloudballoon/features/reset-answered.js";

describe("answered card history", () => {
	it("leaves a history-reset phrase in Markdown and token declarations outside its source count", () => {
		const result = inspectHistory({
			[LOCALE]: { retry: "Retry missed" },
			"src/cloudforest/features/notes.md": "Reset answer history",
			"src/cloudforest/styles/probe.tokens.mjs": {
				offer: "Reset answer history",
			},
		});

		assert.equal(result.code, 0, result.stderr);
		assert.equal(
			result.last,
			"answered-card-history: 1 source files read, 0 findings",
		);
	});

	const balloon = "src/cloudballoon/locales/leave.mjs";
	const check = (label) =>
		inspectHistory({
			[LOCALE]: { retry: "Retry missed" },
			[balloon]: { action: label },
		});

	it("names the product that offers to erase history and keeps the other product’s retry", () => {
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

	it("allows a quiz resume alongside a Forest retry", () => {
		const lawful = check("Resume quiz");

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"answered-card-history: 2 source files read, 0 findings",
			),
		);
	});

	it("detects an answered-history reset in both the locale and control hook", () => {
		const tree = {
			[LOCALE]: { reset: "Reset answered cards" },
			[HOOK]: 'const control = document.querySelector("[data-opens=clear]");',
		};
		const run = inspectHistory(tree);

		assert.equal(run.code, 1);
		assert.match(run.last, TRAILING_2_FINDINGS_PATTERN);
		assert.ok(run.lines.some((line) => line.includes(LOCALE)));
		assert.ok(run.lines.some((line) => line.includes(HOOK)));
	});

	it("allows retry and browser-managed clearing", () => {
		const tree = {
			[LOCALE]: { retry: "Retry missed" },
			[HOOK.replace("reset-answered", "history")]:
				"store.removeItem(answerKey);",
		};
		const run = inspectHistory(tree);

		assert.equal(run.code, 0);
		assert.equal(
			run.last,
			"answered-card-history: 2 source files read, 0 findings",
		);
	});

	for (const wording of [
		"commitRestarts()",
		"<button data-opens='clear'>",
		String.raw`const hook = "data-opens=\"clear\"";`,
		"<button>Reset the deck</button>",
		"<button>Clear questions</button>",
	]) {
		it(`reports a shared history control spelled ${wording}`, () => {
			const path = "src/shared/navigation/control.html";
			const result = inspectHistory({
				[path]: `<p>Clear search</p>\n${wording}`,
			});
			assert.equal(result.code, 1);
			assert.deepEqual(result.lines, [
				`answered-card-history: ${path}:2: answered-card history control`,
				"answered-card-history: 1 source files read, 1 finding",
			]);
		});
	}

	it("finds a reset in a filename when the contents only resume a quiz", () => {
		const result = inspectHistory({ [HOOK]: "const label = 'Resume quiz';" });
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			`answered-card-history: ${HOOK}:1: answered-card history control`,
			"answered-card-history: 1 source files read, 1 finding",
		]);
	});
});
