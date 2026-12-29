// A review needs both sides of the ending address before the table asks for a resource.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPartLoader } from "../../../../../../src/cloudforest/adapters/parts.mjs";
import { startPlayReview } from "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { setup } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";

it("declines an ending address that supplies only the end reason", async (test) => {
	const reads = [];
	setup("screen=end&game=last-card&finish=decks-empty", test);
	globalThis.window.CTales.parts.start = () => ({
		retry: (name) => {
			reads.push(name);
			return Promise.resolve({ state: "failed", reason: "unexpected part" });
		},
	});
	buildPartLoader();
	const messages = [];
	assert.equal(
		await startPlayReview("last-card", (message) => messages.push(message)),
		true,
	);
	assert.deepEqual(messages, [
		"No prepared table for “screen=end&game=last-card&finish=decks-empty”.",
	]);
	assert.deepEqual(reads, []);
});

it("accepts only decimal unsigned 32-bit review seeds and uses fresh entropy otherwise", async (test) => {
	test.mock.method(globalThis.crypto, "getRandomValues", (values) => {
		values[0] = 37;
		return values;
	});
	for (const [seed, expected] of [
		["0", 0],
		["4294967295", 4294967295],
		["4294967296", 37],
		["-1", 37],
		["1.5", 37],
	]) {
		const { play } = await active({
			test,
			gameId: "last-card",
			query: `screen=setup&step=game&game=last-card&seed=${seed}`,
		});
		assert.equal(play.table.seed, expected, seed);
	}
});
