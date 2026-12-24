import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { readFrameLayout } from "./read-frame-layout.mjs";

const element = (id, children = []) => ({
	id,
	tagName: "SPAN",
	childElementCount: children.length,
	textContent: id,
	getBoundingClientRect: () => ({
		x: 0,
		y: 0,
		width: 20,
		height: 20,
		right: 20,
		bottom: 20,
	}),
	getClientRects: () => [{ x: 0, y: 0, width: 20, height: 20 }],
	checkVisibility: () => true,
	getAttribute: () => null,
	querySelectorAll: () => children,
});

const observe = (selector, pseudoColour) => {
	const mark = element("mark");
	const bar = element("bar", [mark]);
	const outsider = element("outside");
	const body = element("body", [bar, mark, outsider]);
	return runInNewContext(`(${readFrameLayout})(${JSON.stringify(selector)})`, {
		document: { body, querySelector: () => bar },
		innerWidth: 100,
		innerHeight: 100,
		getComputedStyle: (node, pseudo) =>
			node === mark && pseudo === "::before"
				? {
						content: '""',
						display: "block",
						backgroundColor: pseudoColour,
						width: "14.4px",
					}
				: { content: "none" },
	});
};

it("a bar comparison measures the bar itself and its children without unrelated page content", () => {
	assert.deepEqual(
		Array.from(observe(".fam", "blue"), (row) => row[1]),
		["bar", "mark"],
	);
});

it("a pseudo-element repaint changes the measured visible layout even at equal element bounds", () => {
	assert.equal(
		JSON.stringify(observe(null, "blue")),
		JSON.stringify(observe(null, "blue")),
	);
	assert.notEqual(
		JSON.stringify(observe(null, "blue")),
		JSON.stringify(observe(null, "white")),
	);
});
