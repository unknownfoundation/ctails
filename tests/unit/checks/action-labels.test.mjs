// A control face must keep every line of its label on its own axis.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

const BASE_BUTTON = "src/shared/views/controls/button.css";
const PRODUCT = "src/cloudsoup/features/controls.css";
const GROUP = ".action button, .row";
const ROW = ".row { text-align: start; }";

describe("FR.01b and FR.22 button label alignment", () => {
	after(removeTrees);

	for (const [claim, selector, declaration, path, faults] of [
		[
			"N131 names the grouped button rule and the start declaration once",
			GROUP,
			"text-align: start",
			BASE_BUTTON,
			[1],
		],
		[
			"N131 keeps a centred grouped rule beside a start-aligned row",
			GROUP,
			"text-align: center",
			BASE_BUTTON,
			[],
		],
		[
			"names a declaration outside a product component folder",
			".pr-face",
			"justify-content: flex-start",
			PRODUCT,
			[1],
		],
		[
			"does not mistake a longer class for a button face",
			".pr-face-caption",
			"text-align: start",
			BASE_BUTTON,
			[],
		],
		[
			"does not mistake an attribute value for a button selector",
			'[title=".btn"]',
			"text-align: start",
			BASE_BUTTON,
			[],
		],
		[
			"names the button rule inside a media query",
			"@media (min-width: 30rem) {\n.pr > .pr-face",
			"justify-content: flex-start",
			BASE_BUTTON,
			[2],
		],
	]) {
		it(claim, () => {
			const rule =
				`${selector} { ${declaration}; }` +
				(selector.startsWith("@media") ? "\n}" : "");
			const result = runCheck("all", makeTree({ [path]: rule + "\n" + ROW }), [
				"--check=action-labels",
			]);
			const affected = selector.split("\n").at(-1);
			assert.deepEqual(
				result.lines.filter((line) => line.startsWith("action-labels: src/")),
				faults.map(
					(line) =>
						`action-labels: ${path}:${line}: ${affected} aligns a button label to the start (${declaration})`,
				),
			);
			assert.equal(result.code, faults.length, result.lines.join("\n"));
			assert.ok(
				result.lines.includes(
					`action-labels: 1 stylesheets read, ${faults.length ? "1 finding" : "0 findings"}`,
				),
			);
			assert.equal(result.last, `all: 1 checks run, ${faults.length} failed`);
		});
	}

	for (const selector of [
		"button",
		".btn",
		".pr",
		".pr-face",
		".choice",
		".choice-text",
		".chip",
		".source-link",
		".cell-press",
		".web-search-mark",
	]) {
		it(`refuses start-aligned text on ${selector}`, () => {
			const result = runCheck(
				"action-labels",
				makeTree({
					[BASE_BUTTON]: `${selector} { text-align: start; }`,
				}),
			);
			assert.equal(result.code, 1);
			assert.deepEqual(result.lines, [
				`action-labels: ${BASE_BUTTON}:1: ${selector} aligns a button label to the start (text-align: start)`,
				"action-labels: 1 stylesheets read, 1 finding",
			]);
		});
	}

	for (const declaration of [
		"text-align: left",
		"justify-content: flex-start",
		"justify-items: self-start",
	]) {
		it(`refuses ${declaration} in a selector list naming a button`, () => {
			const result = runCheck(
				"action-labels",
				makeTree({
					[BASE_BUTTON]: `:is(.btn, .pr) { ${declaration}; }`,
				}),
			);
			assert.equal(result.code, 1);
			assert.deepEqual(result.lines, [
				`action-labels: ${BASE_BUTTON}:1: :is(.btn, .pr) aligns a button label to the start (${declaration})`,
				"action-labels: 1 stylesheets read, 1 finding",
			]);
		});
	}
});
