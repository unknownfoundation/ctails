import assert from "node:assert/strict";
import test from "node:test";
import { play } from "../../../../src/cloudsunset/views/animation.mjs";

test("restarts CSS motion after measuring the drawing without the class", () => {
	const order = [];
	play(
		{
			classList: {
				remove: (name) => order.push("remove " + name),
				add: (name) => order.push("add " + name),
			},
			getBoundingClientRect: () => order.push("measure"),
		},
		"is-peck",
	);
	assert.deepEqual(order, ["remove is-peck", "measure", "add is-peck"]);
});
