import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { PROFILE_SAMPLE } from "../../../../../scripts/shared/testing/fixtures/profile-comparison-sample.mjs";
import { captureProfile } from "./profile-capture.mjs";

const UNEXPECTED_CAPTURE = /capture reached/;

const observeCapture = ({
	address,
	settling,
	mode = "review",
	fillWidth = 145,
	barWidth = 290,
	isBarStanding = false,
}) => {
	const url = `file:///reference/dist/${address}`;
	const profile = {
		...PROFILE_SAMPLE.profile,
		address,
		mode,
		reduced: false,
	};
	const calls = [];
	let loaded;
	const tab = {
		async send(method, parameters) {
			calls.push(method);
			if (method === "Page.addScriptToEvaluateOnNewDocument")
				return { identifier: "clock" };
			if (method === "Page.removeScriptToEvaluateOnNewDocument")
				assert.equal(parameters.identifier, "clock");
			return {};
		},
		async load(target) {
			loaded = target;
			calls.push("load");
			return true;
		},
		async settle() {
			calls.push("settle");
		},
		errors: () => [],
		async js(expression) {
			if (expression === "location.href") return loaded;
			if (
				expression.includes("isForestReplacementFrameReady") ||
				expression.includes(".dealing-card")
			) {
				calls.push("replacement readiness");
				return settling.shift();
			}
			if (expression.includes(".world")) {
				calls.push("entrance readiness");
				let frames = 0;
				return runInNewContext(expression, {
					URL,
					URLSearchParams,
					location: new URL(loaded),
					requestAnimationFrame: (draw) => draw(++frames),
					document: {
						documentElement: { classList: { contains: () => false } },
						querySelector: (selector) =>
							selector === ".world"
								? {
										classList: { contains: () => true },
										matches: () => false,
									}
								: null,
					},
				});
			}
			if (expression.includes(".bar-fill")) {
				calls.push("signal readiness");
				const fill = {
					getAnimations: () =>
						isBarStanding
							? []
							: [
									{
										transitionProperty: "inline-size",
										effect: { getComputedTiming: () => ({ progress: 0 }) },
									},
								],
					getBoundingClientRect: () => ({ width: fillWidth }),
				};
				const bar = { getBoundingClientRect: () => ({ width: barWidth }) };
				const timer = {
					dataset: { signal: "60" },
					style: { getPropertyValue: () => (isBarStanding ? "0" : "60000") },
					querySelector: (selector) =>
						({
							".bar": bar,
							".bar-fill": fill,
						})[selector],
				};
				return runInNewContext(expression, {
					document: {
						querySelector: (selector) =>
							selector === ".question.is-current .timer" ? timer : null,
					},
				});
			}
			return {
				document: { text: "page" },
				profile: { ...profile, fonts: "loaded" },
			};
		},
		async captureFrame() {
			calls.push("capture");
			throw Error("capture reached");
		},
	};
	return {
		run: () => captureProfile(tab, url, profile),
		calls,
		address: () => loaded,
	};
};

test("a replacement profile pins the same seed and clock, then awaits the table twice", async () => {
	const observed = observeCapture({
		address:
			"cloudforest/index.html?screen=table&game=last-card&state=your-turn&notice=progress-lost",
		settling: [false, true, true],
	});
	await assert.rejects(observed.run(), UNEXPECTED_CAPTURE);
	assert.equal(new URL(observed.address()).searchParams.get("seed"), "42");
	assert.deepEqual(observed.calls.slice(2), [
		"Page.addScriptToEvaluateOnNewDocument",
		"load",
		"Page.removeScriptToEvaluateOnNewDocument",
		"replacement readiness",
		"replacement readiness",
		"replacement readiness",
		"capture",
	]);
});

test("a signal profile pins the clock and observes the bar after the entrance", async () => {
	const observed = observeCapture({
		address:
			"cloudballoon/index.html?screen=question&question-time=120&seconds-left=60",
	});
	await assert.rejects(observed.run(), UNEXPECTED_CAPTURE);
	assert.deepEqual(observed.calls.slice(2), [
		"Page.addScriptToEvaluateOnNewDocument",
		"load",
		"Page.removeScriptToEvaluateOnNewDocument",
		"entrance readiness",
		"Animation.setPlaybackRate",
		"settle",
		"signal readiness",
		"capture",
	]);
});

test("a signal bar that stands without a run reaches capture", async () => {
	const observed = observeCapture({
		address:
			"cloudballoon/index.html?screen=question&question-time=120&seconds-left=60",
		isBarStanding: true,
	});
	await assert.rejects(observed.run(), UNEXPECTED_CAPTURE);
	assert.equal(observed.calls.at(-1), "capture");
});

test("a one-pixel signal fill is refused before capture", async () => {
	const observed = observeCapture({
		address:
			"cloudballoon/index.html?screen=question&question-time=120&seconds-left=60",
		fillWidth: 1,
	});
	await assert.rejects(
		observed.run(),
		/Balloon signal bar did not reach its held reading/,
	);
	assert.equal(observed.calls.at(-1), "signal readiness");
});

test("an ordinary no-script profile reaches capture with its scripted home", async () => {
	const observed = observeCapture({
		address: "cloudballoon/index.html?screen=home&script=off",
		mode: "ordinary",
	});
	await assert.rejects(observed.run(), UNEXPECTED_CAPTURE);
	assert.deepEqual(observed.calls.slice(2), [
		"load",
		"entrance readiness",
		"capture",
	]);
});
