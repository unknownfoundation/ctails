import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildSoundScript } from "../../../../scripts/shared/browser-bundles/build-sound-script.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../scripts/shared/config/delivery-support.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import forestSounds from "../../../../src/cloudforest/config/sounds.mjs";
import { buildSoundContext } from "../../../fixtures/shared/sound-context.mjs";
import familySounds from "../../../../src/shared/config/sounds.mjs";
import { buildSoundPreference } from "../../../../src/shared/sound/sound-preference.mjs";
import {
	buildMemoryStorage,
	buildPageNavigationProbe,
	installBrowserGlobals,
} from "../../../support/shared/install-browser-globals.mjs";

it("a query mutes this visit while the switch saves the next visit's preference", (test) => {
	const stored = new Map();
	const state = new Map();
	const switchButton = {
		setAttribute: (name, value) => state.set(name, value),
	};
	installBrowserGlobals(test, {
		localStorage: {
			getItem: (name) => stored.get(name) ?? null,
			setItem: (name, value) => stored.set(name, value),
			removeItem: (name) => stored.delete(name),
		},
		document: {
			documentElement: {},
			readyState: "complete",
			querySelector: () => switchButton,
		},
		window: { AudioContext: buildSoundContext() },
		getComputedStyle: () => ({ getPropertyValue: () => "1ms" }),
	});
	const visit = (query = "") =>
		buildSoundPreference({
			settings: familySounds,
			apiName: "sound",
			soundQuery: new URLSearchParams(query),
			soundParameter: "audio-preview",
		});
	const sound = visit("audio-preview=off");
	assert.equal(window.CTales?.sound, sound);
	assert.equal(typeof sound.press, "function");
	assert.equal(sound.isOn(), false);
	assert.equal(state.get("aria-pressed"), "false");
	assert.deepEqual([...stored], []);

	const next = visit();
	assert.equal(next.isOn(), true);
	assert.equal(state.get("aria-pressed"), "true");
	next.applySoundPreference(false);
	assert.equal(state.get("aria-pressed"), "false");
	assert.deepEqual([...stored], [["sound", "off"]]);
	assert.equal(visit().isOn(), false);
	next.applySoundPreference(true);
	assert.deepEqual([...stored], []);
	assert.equal(visit().isOn(), true);
});

it("keeps the existing family API and syncs a late sound switch when storage is unavailable", (test) => {
	const listeners = new EventTarget();
	const family = { parts: {} };
	const attributes = new Map();
	let button;
	installBrowserGlobals(test, {
		localStorage: {
			getItem: () => {
				throw new Error("storage is unavailable");
			},
			setItem: () => {
				throw new Error("storage is unavailable");
			},
		},
		document: {
			documentElement: {},
			readyState: "loading",
			querySelector: () => button,
			addEventListener: listeners.addEventListener.bind(listeners),
		},
		window: { CTales: family },
	});

	const sound = buildSoundPreference({
		settings: familySounds,
		apiName: "sound",
		soundQuery: new URLSearchParams(),
		soundParameter: "sound",
	});
	assert.equal(window.CTales, family);
	assert.equal(window.CTales.sound, sound);
	assert.equal(sound.isOn(), true);
	button = {
		setAttribute: (name, value) => attributes.set(name, value),
	};
	listeners.dispatchEvent(new Event("DOMContentLoaded"));
	assert.equal(attributes.get("aria-pressed"), "true");
	sound.applySoundPreference(false);
	assert.equal(attributes.get("aria-pressed"), "false");
});

it("turning sound off silences the cues already scheduled", (test) => {
	const disconnections = [];
	const AudioContext = buildSoundContext(disconnections);
	installBrowserGlobals(test, {
		localStorage: {
			getItem: () => null,
			setItem: () => undefined,
			removeItem: () => undefined,
		},
		getComputedStyle: () => ({ getPropertyValue: () => "1ms" }),
		document: {
			documentElement: {},
			readyState: "complete",
			querySelector: () => null,
		},
		window: { AudioContext },
	});
	const sound = buildSoundPreference({
		settings: familySounds,
		apiName: "sound",
		soundQuery: new URLSearchParams(),
		soundParameter: "sound",
	});
	sound.wake();
	sound.applySoundPreference(false);
	assert.deepEqual(disconnections, ["gain"]);
	sound.applySoundPreference(true);
	assert.deepEqual(disconnections, ["gain"]);
});

it("public and review sound visits share the stored preference across products", () => {
	const stored = new Map();
	const open = (api, query, review) => {
		const state = new Map();
		const sandbox = {
			URLSearchParams,
			location: { search: query },
			localStorage: buildMemoryStorage(stored),
			document: {
				documentElement: {},
				readyState: "complete",
				querySelector: () => ({
					setAttribute: (key, value) => state.set(key, value),
				}),
			},
			AudioContext: class {
				constructor() {
					assert.fail("a silenced visit opened audio");
				}
			},
		};
		sandbox.window = sandbox;
		const bundle = buildSoundScript(
			{
				title: "Sound",
				api,
				settings: api === "forestSound" ? forestSounds : familySounds,
			},
			ROOT,
			{
				bundle: BUNDLE_SETTINGS,
				support: DELIVERY_SUPPORT,
				environment: review ? { SITE_STATE_ADDRESSES_ENABLED: "1" } : {},
			},
		);
		runInNewContext(bundle, sandbox);
		return { sound: sandbox.CTales[api], state };
	};
	const plain = open("sound", "?sound=off", false);
	assert.equal(plain.state.get("aria-pressed"), "true");
	const muted = open("sound", "?sound=off", true);
	assert.equal(muted.state.get("aria-pressed"), "false");
	assert.deepEqual([...stored], []);
	const soup = open("sound", "", true);
	assert.equal(soup.state.get("aria-pressed"), "true");
	soup.sound.applySoundPreference(false);
	const forest = open("forestSound", "", false);
	assert.equal(forest.state.get("aria-pressed"), "false");
	assert.equal(forest.sound.isOn(), false);
	assert.deepEqual([...stored], [["sound", "off"]]);
	forest.sound.play("knock");
});

it("every non-off sound record restores the enabled switch without navigation", (test) => {
	const { location, requests: navigation } = buildPageNavigationProbe();
	installBrowserGlobals(test, { location });
	const stored = new Map([["cloudforest.settings", "keep"]]);
	const state = new Map();
	installBrowserGlobals(test, {
		localStorage: buildMemoryStorage(stored),
		document: {
			readyState: "complete",
			querySelector: () => ({
				setAttribute: (key, value) => state.set(key, value),
			}),
		},
		window: { location },
	});
	for (const raw of [
		"{",
		"[]",
		"{}",
		'{"sound":"off","extra":7}',
		"2",
		"on",
		"off",
		null,
	]) {
		if (raw === null) stored.delete("sound");
		else stored.set("sound", raw);
		const sound = buildSoundPreference({
			settings: familySounds,
			apiName: "sound",
			soundQuery: new URLSearchParams(),
			soundParameter: "sound",
		});
		assert.equal(sound.isOn(), raw !== "off", raw);
		assert.equal(state.get("aria-pressed"), raw === "off" ? "false" : "true");
		assert.equal(stored.get("sound"), raw === "off" ? "off" : undefined);
		assert.equal(stored.get("cloudforest.settings"), "keep");
		assert.deepEqual(navigation, []);
	}
});
