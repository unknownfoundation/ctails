import assert from "node:assert/strict";
import { test } from "node:test";
import { animationIds, observeAnimations } from "./browser-animations.mjs";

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

test("holds surviving loops when the browser expires an animation identity", async () => {
	const handlers = new Map();
	const sought = [];
	const session = {
		on: (name, handler) => handlers.set(name, handler),
		send: async (method, options) => {
			if (
				method === "Animation.setPaused" &&
				options.animations.includes("expired")
			)
				throw Error("Could not find animation with given id");
			if (method === "Animation.seekAnimations") sought.push(options);
		},
	};
	const motion = await observeAnimations(session, {
		evaluate: async () => undefined,
	});
	for (const [id, source] of [
		["live", {}],
		["expired", {}],
		["finite", { iterations: 1 }],
	])
		handlers.get("Animation.animationStarted")({
			animation: { id, type: "CSSAnimation", source },
		});
	assert.equal(await motion.hold(0, { loopsOnly: true }), 1);
	assert.deepEqual(sought, [{ currentTime: 0, animations: ["live"] }]);
});
