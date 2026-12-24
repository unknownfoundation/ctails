// The burner holds its lift for the family motion tempo before returning to the score.
import { BUNDLE_SETTINGS } from "../../../../../../scripts/shared/config/bundles.mjs";
import { ROOT } from "../../../../../../scripts/shared/testing/roots.mjs";
import { buildBrowserBundle } from "../../../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { it } from "node:test";

it("the burner rises higher on the next press and returns to its score when the flame goes out", () => {
	const classes = () => {
		const names = new Set();
		return {
			add: (name) => names.add(name),
			remove(...removed) {
				for (const name of removed) names.delete(name);
			},
			toggle: (name, enabled) =>
				enabled ? names.add(name) : names.delete(name),
			contains: (name) => names.has(name),
		};
	};
	const properties = new Map();
	const lift = {
		classList: classes(),
		style: {
			setProperty: (name, value) => properties.set(name, value),
			removeProperty: (name) => properties.delete(name),
		},
	};
	const height = 50;
	let endTransition;
	const aero = {
		parentElement: lift,
		classList: classes(),
		addEventListener: (_, listener) => {
			endTransition = listener;
		},
		getBoundingClientRect: () => ({ height }),
	};
	const holdDurationMs = 1700;
	let translate = "none";
	let sounds = 0;
	let finishBurn;
	let scheduledHold;
	let preference = "full";
	const documentElement = {};
	const { text } = buildBrowserBundle(
		ROOT,
		{
			output: "burner-probe.js",
			contents: `
    import { buildBurner } from './src/cloudballoon/features/flight/managers/burner.mjs';
    import { bindTokenReads } from './src/cloudballoon/adapters/token-reads.mjs';
    bindTokenReads();
    globalThis.startBurn = buildBurner(aero, { sound });
  `,
		},
		BUNDLE_SETTINGS,
	);
	const context = {
		aero,
		document: { documentElement },
		getComputedStyle: (element) =>
			element === documentElement
				? {
						getPropertyValue: (name) =>
							name === "--duration-6" ? `${holdDurationMs}ms` : preference,
					}
				: { translate },
		sound: {
			play: (cue) => {
				assert.equal(cue, "puff");
				sounds++;
			},
		},
		setTimeout: (callback, duration) => {
			finishBurn = callback;
			scheduledHold = duration;
			return 1;
		},
		clearTimeout: () => undefined,
	};
	runInNewContext(text, context);
	const { startBurn } = context;
	startBurn(height);
	assert.equal(aero.classList.contains("is-puff"), true);
	assert.equal(lift.classList.contains("is-up"), true);
	assert.equal(properties.get("--up"), "10.0px");
	assert.equal(lift.classList.contains("is-falling"), false);
	assert.equal(sounds, 1);
	assert.equal(scheduledHold, holdDurationMs);
	translate = "0px -10px";
	startBurn(height);
	assert.equal(properties.get("--up"), "22.5px");
	assert.equal(sounds, 2);
	assert.equal(scheduledHold, holdDurationMs);
	assert.equal(typeof finishBurn, "function");
	finishBurn();
	assert.equal(aero.classList.contains("is-puff"), false);
	assert.equal(properties.get("--up"), "0.0px");
	assert.equal(properties.get("--up-fall-share"), 1);
	assert.equal(lift.classList.contains("is-falling"), true);
	translate = "none";
	endTransition({ propertyName: "translate" });
	assert.equal(lift.classList.contains("is-up"), false);
	assert.equal(lift.classList.contains("is-falling"), false);
	preference = "reduce";
	startBurn(height);
	assert.equal(sounds, 3);
	assert.equal(aero.classList.contains("is-puff"), false);
	assert.equal(lift.classList.contains("is-up"), false);
	assert.equal(properties.get("--up"), "0.0px");
});
