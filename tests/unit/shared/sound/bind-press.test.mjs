import assert from "node:assert/strict";
import { it } from "node:test";
import { bindPress } from "../../../../src/shared/sound/bind-press.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

class PressControl {
	constructor({
		disabled,
		ariaDisabled,
		target,
		insideBar,
		switchButton,
	} = {}) {
		Object.assign(this, {
			disabled,
			ariaDisabled,
			target,
			insideBar,
			switchButton,
		});
	}
	closest(selector) {
		if (selector === ".fam") return this.insideBar ? this : null;
		if (selector === ".fam-sound") return this.switchButton ? this : null;
		return selector.startsWith("button,") ? this : null;
	}
	getAttribute(name) {
		return name === "aria-disabled" ? this.ariaDisabled : null;
	}
	contains(node) {
		return this === node;
	}
}

const bindSound = (test) => {
	const document = new EventTarget();
	const cues = [];
	const window = { getSelection: () => ({ toString: () => "" }) };
	installBrowserGlobals(test, { document, window, Element: PressControl });
	let on = true;
	const sound = {
		press: () => cues.push(["press", on]),
		applySoundPreference: (enabled) => {
			on = enabled;
		},
		isOn: () => on,
	};
	const click = (target, detail = 1) => {
		const event = new Event("click");
		Object.defineProperties(event, {
			target: { value: target },
			detail: { value: detail },
		});
		document.dispatchEvent(event);
	};
	bindPress(Object.freeze(sound));
	return { click, cues, sound, window };
};

it("applies the new sound preference before announcing the switch press", (test) => {
	const { click, cues, sound } = bindSound(test);
	const control = new PressControl({ switchButton: true, insideBar: true });

	assert.equal(sound.isOn(), true);
	click(control);
	assert.equal(sound.isOn(), false);
	click(control);
	assert.equal(sound.isOn(), true);
	assert.deepEqual(cues, [
		["press", false],
		["press", true],
	]);
});

it("plays a cue for an enabled page control while leaving disabled, outward and bar controls quiet", (test) => {
	const { click, cues, sound } = bindSound(test);

	for (const control of [
		{},
		new PressControl({ disabled: true }),
		new PressControl({ ariaDisabled: "true" }),
		new PressControl({ target: "_blank" }),
		new PressControl({ insideBar: true }),
	])
		click(control);
	assert.deepEqual(cues, []);
	click(new PressControl());
	sound.press();
	assert.deepEqual(cues, [
		["press", true],
		["press", true],
	]);
});

it("keeps a pointer selection quiet while a keyboard click on the same control announces a press", (test) => {
	const { click, cues, window } = bindSound(test);
	const control = new PressControl();
	window.getSelection = () => ({
		toString: () => "marked words",
		anchorNode: control,
	});

	click(control);
	assert.deepEqual(cues, []);
	click(control, 0);
	assert.deepEqual(cues, [["press", true]]);
});
