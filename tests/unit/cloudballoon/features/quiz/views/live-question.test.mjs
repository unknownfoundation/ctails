import assert from "node:assert/strict";
import { it } from "node:test";
import { paintPicks } from "../../../../../../src/cloudballoon/features/quiz/views/live-question.mjs";

it("draws the provided pressed and capped states without changing which choice is selected", () => {
	const controls = ["right", "wrong"].map((choice) => ({
		dataset: { choice },
		classList: {
			toggle(name, enabled) {
				assert.equal(name, "is-capped");
				this.capped = enabled;
			},
		},
		setAttribute(name, value) {
			this[name] = value;
		},
	}));
	const confirm = {
		setAttribute(name, value) {
			this[name] = value;
		},
	};
	const word = {};
	const card = {
		querySelector: (selector) => (selector === ".confirm-two" ? confirm : word),
		querySelectorAll: () => controls,
	};
	paintPicks(
		card,
		{
			confirmHidden: false,
			canConfirm: true,
			picksLeft: 0,
			word: "common.confirm",
			choices: new Map([
				["right", { isPicked: true, isCapped: false }],
				["wrong", { isPicked: false, isCapped: true }],
			]),
		},
		(target, key) => {
			target.label = key;
		},
	);
	assert.deepEqual(
		controls.map((button) => [
			button["aria-checked"],
			button.disabled,
			button.classList.capped,
		]),
		[
			["true", false, false],
			["false", true, true],
		],
	);
	assert.equal(confirm["aria-disabled"], "false");
	assert.equal(word.label, "common.confirm");
});
