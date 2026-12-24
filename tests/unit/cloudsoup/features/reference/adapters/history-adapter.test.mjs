import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindReadingPosition,
	writePageFragment,
} from "../../../../../../src/cloudsoup/features/reference/adapters/history-adapter.mjs";

it("stores the scroll for the current entry and restores it after fonts and a frame", async () => {
	const events = new Map();
	const frames = [];
	const scrolls = [];
	const window = {
		addEventListener: (type, callback) => events.set(type, callback),
		requestAnimationFrame: (callback) => frames.push(callback),
		scrollTo: (position) => scrolls.push(position),
		scrollY: 235,
	};
	const history = {
		state: { prior: true },
		replaceState(state) {
			this.state = state;
		},
	};
	bindReadingPosition({
		window,
		history,
		pageDocument: { fonts: { ready: Promise.resolve() } },
		navigation: { type: "navigate" },
	});
	events.get("pagehide")();
	assert.deepEqual(history.state, { prior: true, soupReadingPosition: 235 });
	events.get("pageshow")({ persisted: true });
	await Promise.resolve();
	assert.deepEqual(scrolls, []);
	frames[0]();
	assert.deepEqual(scrolls, [{ top: 235, behavior: "instant" }]);
});

it("pushes a changed fragment once and leaves an already addressed entry alone", () => {
	const writes = [];
	const history = { pushState: (...args) => writes.push(args) };
	const location = new URL(
		"https://example.test/cloudsoup/index.html#previous",
	);
	writePageFragment(history, location, "#previous");
	writePageFragment(history, location, "#cost");
	assert.deepEqual(writes, [[null, "", "#cost"]]);
});

for (const [type, persisted, position, shouldRestore] of [
	["navigate", false, 120, false],
	["navigate", true, 120, true],
	["back_forward", false, 120, true],
	["back_forward", true, Number.NaN, false],
]) {
	it(`restores a reading position only when valid on ${type}, persisted=${persisted}, at ${position}`, async () => {
		let show;
		const scrolls = [];
		bindReadingPosition({
			window: {
				addEventListener: (event, callback) => {
					if (event === "pageshow") show = callback;
				},
				requestAnimationFrame: (callback) => callback(),
				scrollTo: (options) => scrolls.push(options),
			},
			history: { state: { soupReadingPosition: position } },
			pageDocument: { fonts: { ready: Promise.resolve() } },
			navigation: { type },
		});
		show({ persisted });
		await Promise.resolve();
		assert.deepEqual(
			scrolls,
			shouldRestore ? [{ top: 120, behavior: "instant" }] : [],
		);
	});
}
