// Balloon's two reports keep both actions in the family action row.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { browser } from "../lib/browser.mjs";
import { PORT, VIEWS, builtAddress } from "./built-address.mjs";

const REPORTS = [
	["end", ["Retry missed", "Start new"]],
	["summit", ["Other quizzes", "Start new"]],
];
const TOLERANCE = 1;

function readRow() {
	const row = [
		...document.querySelectorAll(".end-card .dialog-sheet-actions"),
	].find((candidate) => candidate.checkVisibility());
	const boxOf = (element) => {
		const { top, bottom, left, right, width } = element.getBoundingClientRect();
		return { middle: (top + bottom) / 2, left, right, width };
	};
	return {
		content: boxOf(row.closest(".end-ordinary, .end-summit")),
		actions: [...row.children].map((action) => ({
			...boxOf(action),
			label: action.textContent.trim(),
		})),
	};
}

let tab;
before(async () => {
	tab = await browser(PORT, { steady: true });
});
after(async () => {
	await tab?.close();
});

describe("FR.18 Balloon report actions", () => {
	for (const [state, labels] of REPORTS)
		for (const view of VIEWS) {
			it(`keeps ${labels.join(" then ")} at the content edges of the ${state} action row at ${view.width}`, async () => {
				assert.ok(
					await tab.load(
						builtAddress("cloudballoon", "index.html?state=" + state),
						view,
					),
				);
				const { content, actions } = await tab.js(`(${readRow})()`);
				const [first, last] = actions;
				assert.deepEqual(
					actions.map((action) => action.label),
					labels,
				);
				assert.ok(
					actions.every(
						(action) => Math.abs(action.middle - first.middle) <= TOLERANCE,
					),
				);
				assert.ok(Math.abs(first.left - content.left) <= TOLERANCE);
				assert.ok(Math.abs(last.right - content.right) <= TOLERANCE);
				assert.ok(Math.abs(first.width - last.width) > TOLERANCE);
				assert.ok(
					actions.every(
						(action) =>
							action.left >= content.left - TOLERANCE &&
							action.right <= content.right + TOLERANCE,
					),
				);
			});
		}
});
