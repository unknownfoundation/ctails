import assert from "node:assert/strict";
import { it } from "node:test";
import { bindQuizPressSound } from "../../../../../../src/cloudballoon/features/quiz/managers/press-sound.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("plays the choice and soft cues only for active quiz controls", (test) => {
	const played = [];
	const selectionAnchor = {};
	let selectedText = "";
	let anchor = selectionAnchor;
	let isOn = true;
	class PressControl {}
	const familySwitch = Object.assign(new PressControl(), {
		closest: (selector) => (selector === ".fam-sound" ? familySwitch : null),
		addEventListener(_type, handler) {
			this.toggle = handler;
		},
	});
	const document = supplyQuizDocument(test, {
		nodes: { ".fam-sound": familySwitch },
		globals: { Element: PressControl },
		window: {
			getSelection: () => ({
				anchorNode: anchor,
				toString: () => selectedText,
			}),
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
	});
	document.addEventListener = (type, handler) => {
		document[type] = handler;
	};
	bindQuizPressSound();
	const press = (
		selectsChoice,
		{
			family = false,
			disabled = false,
			nativeDisabled = false,
			target = "",
			detail = 1,
		} = {},
	) => {
		const control = Object.assign(new PressControl(), {
			disabled: nativeDisabled,
			closest(selector) {
				if (selector === ".fam") return family ? control : null;
				if (selector === ".fam-sound") return null;
				return control;
			},
			getAttribute: () => String(disabled),
			contains: (node) => node === selectionAnchor,
			matches: () => selectsChoice,
			target,
		});
		document.click({ target: control, detail });
	};
	press(true);
	press(false);
	press(true, { disabled: true });
	press(true, { nativeDisabled: true });
	press(true, { family: true });
	press(true, { target: "_blank" });
	assert.deepEqual(played, ["choose", "soft"]);
	selectedText = "selected words";
	press(true);
	assert.deepEqual(played, ["choose", "soft"]);
	press(true, { detail: 0 });
	anchor = {};
	press(false);
	assert.deepEqual(played, ["choose", "soft", "choose", "soft"]);
	document.click({ target: familySwitch, detail: 1 });
	assert.equal(isOn, false);
	document.click({ target: familySwitch, detail: 1 });
	assert.equal(isOn, true);
	assert.deepEqual(played, ["choose", "soft", "choose", "soft"]);
});
