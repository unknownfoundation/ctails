import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { balloonArrivalExpression } from "./balloon-arrival-settle.mjs";

const readArrival = (
	states,
	limit,
	{
		noScript = false,
		homeVisible = false,
		hiddenAncestor = false,
		mode = "review",
		script = noScript ? "off" : null,
	} = {},
) => {
	let frames = 0;
	const context = {
		performance: { now: () => frames },
		requestAnimationFrame: (draw) => {
			frames++;
			draw(frames);
		},
		location: { search: script ? `?screen=home&script=off` : "" },
		URLSearchParams,
		URL,
		document: {
			documentElement: { classList: { contains: () => noScript } },
			querySelector: (selector) =>
				({
					"#home": {
						closest: () => (hiddenAncestor ? {} : null),
						checkVisibility: () => homeVisible,
					},
					".world": {
						classList: { contains: () => !noScript },
						matches: () => states[Math.min(frames - 1, states.length - 1)],
					},
				})[selector] ?? null,
		},
	};
	return {
		reached: runInNewContext(
			balloonArrivalExpression(limit, script, mode),
			context,
		),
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

it("the visible no-script home is settled without a scripted entrance", async () => {
	assert.equal(
		await readArrival([true], 4, { noScript: true, homeVisible: true }).reached,
		true,
	);
	assert.equal(await readArrival([true], 4, { noScript: true }).reached, false);
});

it("an ordinary build with a no-script query waits for the scripted entrance", async () => {
	const result = readArrival([true, false, false], 4, {
		script: "off",
		mode: "ordinary",
		homeVisible: true,
	});
	assert.equal(await result.reached, true);
	assert.equal(result.frames(), 3);
});

it("a review no-script home inside a hidden ancestor is not settled", async () => {
	assert.equal(
		await readArrival([false], 4, {
			noScript: true,
			homeVisible: true,
			hiddenAncestor: true,
		}).reached,
		false,
	);
});
