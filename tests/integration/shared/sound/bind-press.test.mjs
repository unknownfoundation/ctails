// The shipped sound script connects the captured click to preference storage and the switch state.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildPressScript } from "../../../../scripts/shared/browser-bundles/build-sound-script.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../scripts/shared/config/delivery-support.mjs";
import { ROOT as REPOSITORY_ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { buildSoundContext } from "../../../fixtures/shared/sound-context.mjs";
import { buildMemoryStorage } from "../../../support/shared/install-browser-globals.mjs";

const loadPressPage = () => {
	const stored = new Map();
	const switchButton = {
		attributes: new Map(),
		setAttribute(name, value) {
			this.attributes.set(name, value);
		},
		closest: (selector) => (selector === ".fam-sound" ? switchButton : null),
	};
	const clickListeners = [];
	const document = {
		readyState: "complete",
		querySelector: (selector) =>
			selector === ".fam-sound" ? switchButton : null,
		addEventListener(type, listener) {
			if (type === "click") clickListeners.push(listener);
		},
	};
	class Element {}
	Object.setPrototypeOf(switchButton, Element.prototype);
	const context = {
		window: { AudioContext: buildSoundContext() },
		getComputedStyle: () => ({ getPropertyValue: () => "1ms" }),
		document,
		Element,
		URLSearchParams,
		location: { search: "" },
		localStorage: buildMemoryStorage(stored),
	};
	runInNewContext(
		buildPressScript(REPOSITORY_ROOT, BUNDLE_SETTINGS, {
			support: DELIVERY_SUPPORT,
			environment: process.env,
		}),
		context,
	);
	const pressSwitch = () => {
		for (const listener of clickListeners)
			listener({ target: switchButton, detail: 1 });
	};
	return { pressSwitch, stored, switchButton };
};

it("the family sound switch turns the sound off, then on again", () => {
	const page = loadPressPage();
	assert.equal(page.switchButton.attributes.get("aria-pressed"), "true");
	page.pressSwitch();
	assert.equal(page.stored.get("sound"), "off");
	assert.equal(page.switchButton.attributes.get("aria-pressed"), "false");
	page.pressSwitch();
	assert.equal(page.stored.has("sound"), false);
	assert.equal(page.switchButton.attributes.get("aria-pressed"), "true");
});
