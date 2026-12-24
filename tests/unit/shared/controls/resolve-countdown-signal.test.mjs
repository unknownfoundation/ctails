import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveCountdownSignal } from "../../../../src/shared/controls/resolve-countdown-signal.mjs";

it("selects the nearest reached countdown signal, including its exact boundary", () => {
	const signals = [1, 3, 5];

	assert.deepEqual(
		[6, 5, 4, 3, 2, 1, 0].map((seconds) =>
			resolveCountdownSignal(seconds, signals),
		),
		[undefined, 5, 5, 3, 3, 1, 1],
	);
});
