// rejects disabled and inert controls before checking visibility.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isVisiblePlayTarget,
	readPanelButtons,
	hasPlayableFocus,
} from "../../../../../../src/cloudforest/features/table/adapters/focus-controls.mjs";

it("rejects disabled and inert controls before checking visibility", () => {
	const control = (inert, disabled) => ({
		closest: () => (inert ? {} : null),
		matches: () => disabled,
		checkVisibility: () => {
			assert.equal(inert || disabled, false);
			return true;
		},
	});
	assert.equal(isVisiblePlayTarget(control(false, false)), true);
	assert.equal(isVisiblePlayTarget(control(true, false)), false);
	assert.equal(isVisiblePlayTarget(control(false, true)), false);
});

it("reads no buttons from a panel the table does not hold", () => {
	const asked = [];
	const table = {
		querySelector: (selector) => {
			asked.push(selector);
			return null;
		},
	};
	assert.deepEqual(readPanelButtons(table, ".missing"), []);
	assert.deepEqual(asked, [".missing"]);
});

it("holds focus playable only when a control other than the page body has it and the game accepts that control", () => {
	const body = {};
	const control = {};
	const asked = [];
	const playable = (element) => {
		asked.push(element);
		return element === control;
	};
	const onPage = (activeElement) => ({
		ownerDocument: { body, activeElement },
	});
	assert.equal(hasPlayableFocus(onPage(body), playable), false);
	assert.deepEqual(asked, []);
	assert.equal(hasPlayableFocus(onPage(control), playable), true);
	assert.equal(hasPlayableFocus(onPage({}), playable), false);
});
