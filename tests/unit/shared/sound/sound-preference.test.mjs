import assert from "node:assert/strict";
import { it } from "node:test";
import { startSound } from "../../../../src/shared/sound/sound-preference.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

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
		window: {},
	});
	const visit = (query = "") =>
		startSound({}, "sound", new URLSearchParams(query));
	const sound = visit("sound=off");
	assert.equal(window.CTales?.sound, sound);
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

	const sound = startSound({}, "sound", new URLSearchParams());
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

it("a stored sound value outside the preference contract is removed when read", (test) => {
	const stored = new Map([["sound", "on"]]);
	installBrowserGlobals(test, {
		localStorage: {
			getItem: (key) => stored.get(key) ?? null,
			removeItem: (key) => stored.delete(key),
		},
		document: { readyState: "complete", querySelector: () => null },
		window: {},
	});
	assert.equal(startSound({}, "sound", new URLSearchParams()).isOn(), true);
	assert.equal(stored.has("sound"), false);
});

it("turning sound off silences the cues already scheduled", (test) => {
	const disconnections = [];
	const parameter = () => ({
		setValueAtTime: () => undefined,
		exponentialRampToValueAtTime: () => undefined,
	});
	class AudioContext {
		currentTime = 0;
		state = "running";
		destination = {};
		createDynamicsCompressor() {
			return {
				threshold: {},
				knee: {},
				ratio: {},
				attack: {},
				release: {},
				connect: () => undefined,
			};
		}
		createGain() {
			return {
				gain: parameter(),
				connect: () => undefined,
				disconnect: () => disconnections.push("gain"),
			};
		}
	}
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
	const sound = startSound(
		{ limiter: { thresholdDb: -6, kneeDb: 3, compressionRatio: 4 } },
		"sound",
		new URLSearchParams(),
	);
	sound.wake();
	sound.applySoundPreference(false);
	assert.deepEqual(disconnections, ["gain"]);
	sound.applySoundPreference(true);
	assert.deepEqual(disconnections, ["gain"]);
});
