import assert from "node:assert/strict";
import { it } from "node:test";
import { showView } from "../../../../../../src/cloudsoup/features/reference/managers/show-view.mjs";

const setup = (fonts = Promise.resolve()) => {
	const calls = [];
	const target = {};
	const layout = {
		readFonts: () => fonts,
		isRow: (element) => element === target,
		isReturning: false,
		focusTargetHeading: (element) => calls.push(["focus", element]),
	};
	const view = { paintInkReady: () => calls.push("ink") };
	const behaviors = {
		applyTableFits: (inView) => calls.push(["fit", inView]),
		rows: {
			applyRowOpen: (...args) => calls.push(args),
			showPageTarget: (element) => calls.push(["reveal", element]),
		},
		applyCurrentPanel: () => calls.push("panel"),
	};
	return {
		calls,
		target,
		show: (element) =>
			showView({ layout, view, presentation: behaviors, target: element }),
	};
};

it("waits for the page's fonts before marking the first frame ready", async () => {
	const { promise, resolve } = Promise.withResolvers();
	const { calls, show } = setup(promise);
	show(null);
	assert.deepEqual(calls, [["fit", true], "panel"]);
	resolve();
	await promise;
	assert.equal(calls.at(-1), "ink");
});

it("opens the addressed row before revealing and focusing its heading", () => {
	const { calls, show, target } = setup();
	show(target);
	assert.deepEqual(calls.slice(1), [
		[target, true, false],
		["reveal", target],
		["focus", target],
		"panel",
	]);
});
