// keeps an unchanged menu mounted and draws each choice's availability.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintLengthChoices } from "../../../../../../src/cloudforest/features/setup/views/setup-areas.mjs";

it("keeps an unchanged menu mounted and draws each choice's availability", () => {
	const inputs = [{ value: "5" }, { value: "10" }, { value: "15" }];
	const choices = { dataset: { menu: "rungs-5-10-15" } };
	const legend = { dataset: {} };
	const field = {};
	const lookup = (selector) =>
		new Map([
			[".length-setting", field],
			["legend", legend],
			[".length-choices", choices],
		]).get(selector) ?? field;
	paintLengthChoices({
		dialog: {},
		findElement: lookup,
		selectElements: () => inputs,
		page: { createElement: () => assert.fail("Unchanged menu") },
		label: "Rungs",
		menu: [5, 10, 15],
		unit: "rungs",
		selectable: [5, 15],
		chosen: 15,
	});
	assert.deepEqual(inputs, [
		{ value: "5", checked: false, disabled: false },
		{ value: "10", checked: false, disabled: true },
		{ value: "15", checked: true, disabled: false },
	]);
	assert.deepEqual(legend, {
		dataset: { label: "setup.rungs" },
		textContent: "Rungs",
	});
});
