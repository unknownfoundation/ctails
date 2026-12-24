import assert from "node:assert/strict";
import { test } from "node:test";
import { animationIds } from "./animation-ids.mjs";

test("timed holds exclude canceled animations and transitions while still holds use active loops", () => {
	const started = new Map([
		[
			"live",
			{
				active: true,
				animation: {
					id: "live",
					type: "CSSAnimation",
					source: { iterations: 1 },
				},
			},
		],
		[
			"loop",
			{
				active: true,
				animation: { id: "loop", type: "CSSAnimation", source: {} },
			},
		],
		[
			"canceled",
			{
				active: false,
				animation: { id: "canceled", type: "CSSAnimation", source: {} },
			},
		],
		[
			"transition",
			{
				active: true,
				animation: {
					id: "transition",
					type: "CSSTransition",
					source: { iterations: 1 },
				},
			},
		],
	]);
	assert.deepEqual(animationIds(started, false), ["live", "loop"]);
	assert.deepEqual(animationIds(started, true), ["loop"]);
	assert.deepEqual(animationIds(started, false, { activeOnly: false }), [
		"live",
		"loop",
		"canceled",
	]);
});
