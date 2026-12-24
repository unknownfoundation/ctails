import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import "../../../../../../src/cloudforest/features/table/managers/focus.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";

it("RM.03 Escape pause and resume return focus to the same card after the hand repaints", () => {
	const secondId = "second-card";
	const restored = [];
	const card = (id) => ({
		closest: (selector) =>
			selector === "[inert]" ? null : { dataset: { card: id } },
		matches: () => false,
		checkVisibility: () => true,
		hasAttribute: () => true,
		focus() {
			restored.push(this);
			document.activeElement = this;
		},
		scrollIntoView() {},
	});
	const active = card(secondId),
		remounted = card(secondId);
	const document = { activeElement: active };
	const position = { covers: [], endReason: null };
	const sandbox = {
		pageDocument: document,
		playing: { table: position },
		table: { hidden: false },
		tablePauseButton: {},
		questionWindow: { hidden: true },
		stackedArrangement: { matches: false },
		selectElements: () => [card("first-card"), remounted],
		applyPlayIntent: () => {
			position.covers = ["pause"];
			document.activeElement = {};
		},
		startPlayingAgain: () => {
			position.covers = [];
		},
	};
	const pressEscape = runForestModules(
		[
			"features/table/managers/focus.mjs",
			"features/table/managers/card-presses.mjs",
		],
		`
    () => {
      applyTablePause();
      applyTablePause();
      if (tablePauseFocus) focusStoredTableTarget();
    }
  `,
		sandbox,
		{ skipInitializers: ["features/table/managers/card-presses.mjs"] },
	);
	pressEscape();
	assert.equal(restored[0], remounted);
	assert.deepEqual(position.covers, []);
});
