// returns the browser animation started with the supplied timing.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindMotionPreference,
	scrollWithMotion,
	startMotionAnimation,
} from "../../../../src/shared/motion/motion.mjs";
import { readReducedMotion } from "../../../../src/shared/adapters/screen.mjs";

it("returns the browser animation started with the supplied timing", () => {
	const motion = {},
		calls = [];
	const frames = [{ opacity: 0 }, { opacity: 1 }];
	const timing = { duration: 600, fill: "forwards" };
	const element = {
		ownerDocument: {
			defaultView: {
				document: { documentElement: {} },
				getComputedStyle: () => ({ getPropertyValue: () => "full" }),
			},
		},
		animate: (...args) => {
			calls.push(args);
			return motion;
		},
	};
	assert.equal(startMotionAnimation({ element, frames, timing }), motion);
	assert.deepEqual(calls, [[frames, timing]]);
});

it("settles a newly started animation immediately under reduced motion", () => {
	let completed = false;
	const frames = [{ translate: "0px" }, { translate: "10px" }];
	const motion = {
		effect: {
			getKeyframes: () => frames,
			getTiming: () => ({ iterations: 1 }),
		},
		finish: () => {
			completed = true;
		},
	};
	const element = {
		ownerDocument: {
			defaultView: {
				document: { documentElement: {} },
				getComputedStyle: () => ({ getPropertyValue: () => "reduce" }),
			},
		},
		animate: () => motion,
	};
	assert.equal(
		startMotionAnimation({ element, frames, timing: { duration: 600 } }),
		motion,
	);
	assert.equal(completed, true);
});

it("reduced motion retains a fixed-transform opacity crossfade and a delay", () => {
	const page = motionPage("reduce");
	const calls = [];
	const element = {
		animate: (motionFrames, flightTiming) => ({
			effect: {
				getKeyframes: () => motionFrames,
				getTiming: () => ({ iterations: 1 }),
			},
			finish: () => calls.push("finished"),
			frames: motionFrames,
			timing: flightTiming,
		}),
	};
	const frames = [
		{ transform: "translate(10px, 0px)", opacity: 1 },
		{ transform: "translate(10px, 0px)", opacity: 0 },
	];
	const timing = { duration: 320, delay: 150, fill: "both" };
	assert.deepEqual(
		startMotionAnimation({ element, frames, timing, view: page.view }).timing,
		{ duration: 320, delay: 150, fill: "both" },
	);
	assert.deepEqual(
		startMotionAnimation({ element, frames: [], timing, view: page.view })
			.timing,
		{ duration: 320, delay: 150, fill: "both" },
	);
	assert.deepEqual(calls, []);
});

it("reduced motion settles even opacity-only loops without trying to finish an infinite effect", () => {
	const page = motionPage("reduce");
	let iterations = Infinity;
	const finished = [];
	const element = {
		animate: () => ({
			effect: {
				getKeyframes: () => [{ opacity: 0 }, { opacity: 1 }],
				getTiming: () => ({ iterations }),
				updateTiming: (timing) => {
					iterations = timing.iterations;
				},
			},
			finish: () => finished.push(iterations),
		}),
	};
	startMotionAnimation({
		element,
		frames: [],
		timing: { duration: 320, iterations },
		view: page.view,
	});
	assert.deepEqual(finished, [1]);
});

const motionPage = (initialPreference = "full") => {
	let preference = initialPreference;
	const media = new EventTarget();
	const document = new EventTarget();
	document.documentElement = {};
	const animations = [];
	document.getAnimations = () => animations;
	const queries = [];
	const view = {
		document,
		getComputedStyle: () => ({
			getPropertyValue: (name) => {
				assert.equal(name, "--motion-preference");
				return preference;
			},
		}),
		matchMedia: (query) => {
			queries.push(query);
			return media;
		},
	};
	return {
		view,
		animations,
		queries,
		change: (next) => {
			preference = next;
			media.dispatchEvent(new Event("change"));
		},
	};
};

it("the shared decision follows the resolved system preference through both changes", () => {
	const page = motionPage();
	assert.equal(readReducedMotion(page.view), false);
	page.change("reduce");
	assert.equal(readReducedMotion(page.view), true);
	page.change("full");
	assert.equal(readReducedMotion(page.view), false);
});

it("a preference change completes running and paused motions and settles the owning feature once", async () => {
	const page = motionPage();
	const effects = [];
	const animationWithFinish = (
		name,
		playState,
		frames = [{ scale: "1" }, { scale: "2" }],
	) => {
		let resolve;
		const finished = new Promise((complete) => {
			resolve = complete;
		});
		return {
			playState,
			finished,
			effect: {
				getKeyframes: () => frames,
				getTiming: () => ({ iterations: 1 }),
				getComputedTiming: () => ({ endTime: 600 }),
			},
			finish: () => {
				effects.push(name);
				resolve();
			},
		};
	};
	page.animations.push(
		animationWithFinish("running", "running"),
		animationWithFinish("paused", "paused"),
		animationWithFinish("finished", "finished"),
		animationWithFinish("fade", "running", [{ opacity: 0 }, { opacity: 1 }]),
	);
	bindMotionPreference(page.view, () => effects.push("settled"));
	assert.deepEqual(page.queries, ["(prefers-reduced-motion: reduce)"]);
	page.change("full");
	assert.deepEqual(effects, []);
	page.change("reduce");
	assert.deepEqual(effects, ["running", "paused", "settled"]);
	await Promise.all(
		page.animations.slice(0, 2).map((animation) => animation.finished),
	);
	page.change("full");
	assert.deepEqual(effects, ["running", "paused", "settled"]);
});

it("a smooth scroll lands on the same target immediately when motion is reduced", () => {
	const page = motionPage();
	const landings = [];
	const target = {
		scrollIntoView: (listenerOptions) => landings.push(listenerOptions),
	};
	const options = { behavior: "smooth", block: "start" };
	bindMotionPreference(page.view);
	scrollWithMotion(target, options, page.view);
	assert.deepEqual(landings, [options]);
	page.change("reduce");
	assert.deepEqual(landings, [
		options,
		{ behavior: "instant", block: "start" },
	]);
	scrollWithMotion(target, options, page.view);
	assert.deepEqual(landings.at(-1), { behavior: "instant", block: "start" });
	page.change("full");
	scrollWithMotion(target, options, page.view);
	page.view.document.dispatchEvent(new Event("scrollend"));
	page.change("reduce");
	assert.equal(landings.length, 4, "a completed scroll is not replayed");
});
