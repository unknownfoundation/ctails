import assert from "node:assert/strict";
import test from "node:test";
import { paintRestartedAnimation } from "../../../../src/cloudsunset/shared/animation.mjs";

test("restarts CSS motion after measuring the drawing without the class", () => {
	const order = [];
	paintRestartedAnimation(
		{
			classList: {
				remove: (name) => order.push(`remove ${name}`),
				add: (name) => order.push(`add ${name}`),
			},
			getBoundingClientRect: () => order.push("measure"),
		},
		"is-peck",
	);
	assert.deepEqual(order, ["remove is-peck", "measure", "add is-peck"]);
});
