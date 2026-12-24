import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { readFrameLayout } from "../frames/read-frame-layout.mjs";
import { measurePage } from "../geometry/measure.mjs";
import {
	captureDesignSystemSpecimen,
	waitForDesignSystemSpecimenClip,
} from "./design-system-specimen-clip.mjs";

const observeClip = (states) => {
	let frame = 0;
	let scrolled = false;
	const state = () => states[Math.min(frame - 1, states.length - 1)];
	const specimen = {
		scrollIntoView: () => {
			scrolled = true;
		},
		getBoundingClientRect: () => ({
			left: state().left,
			right: state().left + 1440,
			top: 160,
			bottom: 640,
			width: 1440,
			height: 480,
		}),
	};
	const clip = runInNewContext(
		`(${waitForDesignSystemSpecimenClip})(specimen)`,
		{
			specimen,
			innerWidth: 1920,
			innerHeight: 900,
			performance: { now: () => frame * 1000 },
			requestAnimationFrame: (draw) => {
				frame++;
				draw();
			},
			document: {
				elementFromPoint: () => (state().covered ? {} : specimen),
			},
		},
	);
	return { clip, frames: () => frame, scrolled: () => scrolled };
};

test("a screenshot clip waits through a sticky cover and a moving scroll", async () => {
	const observed = observeClip([
		{ left: 0, covered: true },
		{ left: 110 },
		{ left: 200 },
		{ left: 200 },
	]);
	assert.deepEqual(
		{ ...(await observed.clip) },
		{ x: 200, y: 160, width: 1440, height: 480 },
	);
	assert.equal(observed.scrolled(), true);
	assert.equal(observed.frames(), 4);
});

test("a clipped or covered specimen cannot supply a screenshot clip", async () => {
	for (const state of [{ left: 600 }, { left: 200, covered: true }])
		await assert.rejects(observeClip([state]).clip);
});

test("the final clip and settled child stay the same through capture", async () => {
	const clip = { x: 200, y: 160, width: 1440, height: 480 };
	for (const fault of [null, "move", "navigate"]) {
		const calls = [];
		const capture = captureDesignSystemSpecimen({
			width: 1440,
			specimen: {
				async evaluate(read) {
					if (read === waitForDesignSystemSpecimenClip) {
						calls.push("clip");
						return clip;
					}
					calls.push("after");
					return { ...clip, x: fault === "move" ? 201 : clip.x };
				},
			},
			frame: {
				async waitForFunction() {
					calls.push("document");
					return {
						async evaluate(_read, width) {
							if (width !== undefined) {
								assert.equal(width, 1440);
								calls.push("child");
								return;
							}
							calls.push("same-document");
							return fault !== "navigate";
						},
						async dispose() {
							calls.push("dispose");
						},
					};
				},
				async evaluate(read, options) {
					if (options !== undefined) {
						assert.deepEqual(options, {
							holdLoops: true,
							preservePaused: true,
						});
						calls.push("settle");
						return;
					}
					if (read !== measurePage && read !== readFrameLayout) {
						runInNewContext(`(${read})()`, {
							document: {
								documentElement: {
									style: {
										setProperty(name, value) {
											assert.equal(name, "--motion-loop-name");
											assert.equal(value, "none");
										},
									},
								},
							},
						});
						calls.push("hold-drawing-loops");
						return;
					}
					calls.push("read");
					return [];
				},
			},
			page: {
				async screenshot(options) {
					assert.deepEqual(options, { clip });
					calls.push("screenshot");
					return "pixels";
				},
			},
		});
		if (fault)
			await assert.rejects(
				capture,
				fault === "move" ? /moved during capture/ : /navigated during capture/,
			);
		else
			assert.deepEqual(await capture, {
				png: "pixels",
				measure: [],
				layout: [],
			});
		assert.deepEqual(calls, [
			"clip",
			"document",
			"child",
			"hold-drawing-loops",
			"settle",
			"read",
			"read",
			"screenshot",
			"after",
			...(fault === "move" ? [] : ["same-document"]),
			"dispose",
		]);
	}
});

// The observer starts loading the child only when the host scroll reaches it.
test("capture waits for the replacement document before reading the specimen", async () => {
	let ready = false;
	const clip = { x: 200, y: 160, width: 1440, height: 480 };
	const page = {
		async screenshot() {
			return "pixels";
		},
	};
	const frame = {
		async waitForFunction(predicate) {
			const document = { readyState: "complete", querySelector: () => null };
			const read = () => runInNewContext(`(${predicate})()`, { document });
			assert.equal(read(), false);
			document.querySelector = () => ({ childElementCount: 1 });
			assert.equal(read(), document);
			ready = true;
			return {
				async evaluate() {
					return true;
				},
				async dispose() {
					ready = false;
				},
			};
		},
		async evaluate() {
			if (!ready) throw Error("Execution context was destroyed");
			return [];
		},
	};
	const captured = await captureDesignSystemSpecimen({
		specimen: {
			async evaluate() {
				return clip;
			},
		},
		frame,
		page,
		width: 1440,
	});
	assert.equal(captured.png, "pixels");
});

test("two captures settle animated specimens to the same paint and preserve a paused notice", async () => {
	const clip = { x: 200, y: 160, width: 1440, height: 480 };
	const captureAt = async (phase) => {
		let drawingPhase = phase;
		const animationAt = (currentTime, endTime, playState = "running") => ({
			currentTime,
			playState,
			effect: {
				getComputedTiming: () => ({ endTime }),
				target: { matches: () => false },
			},
			finish() {
				this.currentTime = endTime;
				this.playState = "finished";
			},
			pause() {
				this.playState = "paused";
			},
		});
		const animations = [
			animationAt(phase, 1200),
			animationAt(phase, Infinity),
			animationAt(250, 500, "paused"),
		];
		const paint = () => [
			...animations.map(({ currentTime, playState }) => ({
				currentTime,
				playState,
			})),
			{ drawingPhase },
		];
		return captureDesignSystemSpecimen({
			width: 1440,
			specimen: {
				async evaluate() {
					return clip;
				},
			},
			frame: {
				async waitForFunction() {
					return {
						async evaluate() {
							return true;
						},
						dispose: async () => undefined,
					};
				},
				async evaluate(read, options) {
					if (read === measurePage || read === readFrameLayout) return paint();
					return runInNewContext(`(${read})(options)`, {
						options,
						document: {
							getAnimations: () => animations,
							documentElement: {
								style: {
									setProperty(name, value) {
										assert.equal(name, "--motion-loop-name");
										assert.equal(value, "none");
										drawingPhase = 0;
									},
								},
							},
						},
						requestAnimationFrame: (draw) => draw(),
					});
				},
			},
			page: {
				async screenshot() {
					return Buffer.from(JSON.stringify(paint()));
				},
			},
		});
	};
	const first = await captureAt(100);
	const second = await captureAt(700);
	assert.deepEqual(first, second);
	assert.deepEqual(first.layout, [
		{ currentTime: 1200, playState: "finished" },
		{ currentTime: 0, playState: "paused" },
		{ currentTime: 250, playState: "paused" },
		{ drawingPhase: 0 },
	]);
});
