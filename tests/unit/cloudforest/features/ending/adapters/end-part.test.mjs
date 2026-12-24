// The replay adapter reads the named control through the supplied page.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	end,
	startBoardPage,
} from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { buildPartLoader } from "../../../../../../src/cloudforest/adapters/parts.mjs";
import { loadEnd } from "../../../../../../src/cloudforest/features/ending/adapters/end-part.mjs";
import { readReplayControl } from "../../../../../../src/cloudforest/features/ending/adapters/ending-controls.mjs";
import {
	applyScriptWords,
	formatWord,
} from "../../../../../../src/cloudforest/shared/script-word-book.mjs";

it("finds the replay control in the handed-in page", () => {
	const replay = {};
	const found = readReplayControl({
		getElementById: (id) => (id === "end-again" ? replay : null),
	});
	assert.equal(found, replay);
});

const probeEndPart = (test) => {
	const calls = [];
	const labelled = [
		{ dataset: { label: "first" }, textContent: "First" },
		{ dataset: { label: "second" }, textContent: "Second" },
	];
	const screen = {
		name: "screen",
		querySelectorAll: (selector) => {
			calls.push(["selected", selector, "screen"]);
			return labelled;
		},
	};
	const main = {
		lastElementChild: screen,
		insertAdjacentHTML: (position, markup) =>
			calls.push(["inserted", position, markup]),
	};
	const page = {
		documentElement: { dataset: {} },
		getElementById: (id) =>
			({
				main,
				table: {},
				"table-style-end": {
					before: (sheet) => {
						calls.push(["styles"]);
						sheet.onload();
					},
				},
			})[id],
		createElement: () => ({}),
	};
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.document = page;
	globalThis.window = {
		CTales: {
			parts: {
				start: () => ({
					retry: (name) => {
						calls.push(["part", name]);
						return {
							state: "ready",
							content: {
								markup: "<section>end</section>",
								drawings: { fox: "drawn" },
							},
						};
					},
				}),
			},
		},
	};
	startBoardPage({ params: {} });
	buildPartLoader();
	applyScriptWords({});
	return { loadEnd, calls, screen };
};

it("loads the ending part with the table styles, adds its screen last to the page and gives it its drawings, words and owner", async (test) => {
	const { calls, screen } = probeEndPart(test);
	const drawings = await loadEnd();
	assert.deepEqual(calls.slice(0, 2), [["part", "end"], ["styles"]]);
	assert.deepEqual(calls.slice(2), [
		["inserted", "beforeend", "<section>end</section>"],
		["selected", "[data-label]", "screen"],
	]);
	assert.equal(end, screen);
	assert.equal(formatWord("first"), "First");
	assert.equal(formatWord("second"), "Second");
	assert.deepEqual(drawings, { fox: "drawn" });
});
