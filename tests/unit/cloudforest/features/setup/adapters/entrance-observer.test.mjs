// The same group starts once even if it is seen again.
import assert from "node:assert/strict";
import { it } from "node:test";
import { observeGroupEntrance } from "../../../../../../src/cloudforest/features/setup/adapters/entrance-observer.mjs";

it("stops observing each group before reporting its entrance", () => {
	const calls = [];
	const first = { id: "first" },
		second = { id: "second" };
	let deliver;
	class Observer {
		constructor(readEntries) {
			deliver = readEntries;
		}
		observe(group) {
			calls.push(["observe", group.id]);
		}
		unobserve(group) {
			calls.push(["unobserve", group.id]);
		}
	}
	observeGroupEntrance(
		[first, second],
		(group) => calls.push(["enter", group.id]),
		{ IntersectionObserver: Observer },
	);
	deliver([
		{ target: first, isIntersecting: false },
		{ target: second, isIntersecting: true },
	]);
	assert.deepEqual(calls, [
		["observe", "first"],
		["observe", "second"],
		["unobserve", "second"],
		["enter", "second"],
	]);
});
