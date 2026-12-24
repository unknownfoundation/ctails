import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { settleBalloonFrame } from "./balloon-arrival-settle.mjs";

const readArrival = (states, limit) => {
	let frames = 0;
	const context = {
		performance: { now: () => frames },
		requestAnimationFrame: (draw) => {
			frames++;
			draw();
		},
		document: {
			querySelector: () => ({
				classList: { contains: () => true },
				matches: () => states[Math.min(frames - 1, states.length - 1)],
			}),
		},
	};
	return {
		reached: runInNewContext(`(${settleBalloonFrame})(${limit})`, context),
		frames: () => frames,
	};
};

it("does not capture between the cloud's end and the sun's end", async () => {
	const result = readArrival([true, false, true, true, false, false], 10);
	assert.equal(await result.reached, true);
	assert.equal(result.frames(), 6);
});

it("refuses an entrance that never reaches its resting frame", async () => {
	assert.equal(await readArrival([true], 4).reached, false);
});
