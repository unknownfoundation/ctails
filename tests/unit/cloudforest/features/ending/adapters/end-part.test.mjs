// The replay adapter reads the named control through the supplied page.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readReplayControl } from "../../../../../../src/cloudforest/features/ending/adapters/end-part.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("finds the replay control in the handed-in page", () => {
	const replay = {};
	const found = readReplayControl({
		getElementById: (id) => (id === "end-again" ? replay : null),
	});
	assert.equal(found, replay);
});

const probeEndPart = () => {
	const calls = [];
	const labelled = [{ name: "first" }, { name: "second" }];
	const screen = { name: "screen" };
	const main = {
		lastElementChild: screen,
		insertAdjacentHTML: (position, markup) =>
			calls.push(["inserted", position, markup]),
	};
	const loadEnd = runForestModules({
		paths: ["features/ending/adapters/end-part.mjs"],
		source: "loadEnd",
		sandbox: {
			main,
			pageDocument: {},
			DATA_LABEL: "[data-label]",
			END_AGAIN: "end-again",
			loadPart: (name) => {
				calls.push(["part", name]);
				return Promise.resolve({
					markup: "<section>end</section>",
					drawings: { fox: "drawn" },
				});
			},
			loadTableStyles: async () => calls.push(["styles"]),
			bindEndingScreen: (bound) => calls.push(["screen", bound.name]),
			selectElements: (selector, scope) => {
				calls.push(["selected", selector, scope.name]);
				return labelled;
			},
			writePageWord: (element) => calls.push(["word", element.name]),
		},
	});
	return { loadEnd, calls };
};

it("loads the ending part with the table styles, adds its screen last to the page and gives it its drawings, words and owner", async () => {
	const { loadEnd, calls } = probeEndPart();
	const drawings = [];

	await loadEnd((given) => drawings.push(given));

	assert.deepEqual(calls.slice(0, 2), [["part", "end"], ["styles"]]);
	assert.deepEqual(calls.slice(2), [
		["inserted", "beforeend", "<section>end</section>"],
		["screen", "screen"],
		["selected", "[data-label]", "screen"],
		["word", "first"],
		["word", "second"],
	]);
	assert.deepEqual(drawings, [{ fox: "drawn" }]);
});
