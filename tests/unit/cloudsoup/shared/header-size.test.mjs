import assert from "node:assert/strict";
import { it } from "node:test";
import { paintTopBarHeight } from "../../../../src/cloudsoup/shared/header-size.mjs";

it("writes the measured top bar height once in CSS pixels", () => {
	const writes = [];
	paintTopBarHeight(
		{ style: { setProperty: (...args) => writes.push(args) } },
		85,
	);
	assert.deepEqual(writes, [["--top-height", "85px"]]);
});
