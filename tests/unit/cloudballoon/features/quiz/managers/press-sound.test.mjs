import assert from "node:assert/strict";
import { it } from "node:test";
import { bindQuizPressSound } from "../../../../../../src/cloudballoon/features/quiz/managers/press-sound.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("plays the choice and soft cues only for active quiz controls", (test) => {
	const played = [];
	let isOn = true;
	const familySwitch = {
		addEventListener(_type, handler) {
			this.toggle = handler;
		},
	};
	const document = supplyQuizDocument(test, {
		nodes: { ".fam-sound": familySwitch },
		window: {
			CTales: {
				balloonSound: {
					play: (cue) => played.push(cue),
					isOn: () => isOn,
					applySoundPreference: (value) => {
						isOn = value;
					},
				},
			},
		},
		globals: { getSelection: () => "" },
	});
	document.addEventListener = (type, handler) => {
		document[type] = handler;
	};
	bindQuizPressSound();
	const press = (
		selectsChoice,
		{ family = false, disabled = false, target = "" } = {},
	) => {
		const control = {
			closest: () => family,
			getAttribute: () => String(disabled),
			matches: () => selectsChoice,
			target,
		};
		document.click({ target: { closest: () => control } });
	};
	press(true);
	press(false);
	press(true, { disabled: true });
	press(true, { family: true });
	press(true, { target: "_blank" });
	assert.deepEqual(played, ["choose", "soft"]);
	familySwitch.toggle();
	assert.equal(isOn, false);
});
