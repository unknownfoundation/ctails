// treats the dialog edge as inside and rejects another target.
import assert from "node:assert/strict";
import { it } from "node:test";
import { outsideSheet } from "../../../../../src/cloudforest/features/about/about-adapter.mjs";

it("treats the dialog edge as inside and rejects another target", () => {
	const sheet = {
		getBoundingClientRect: () => ({ left: 20, right: 80, top: 10, bottom: 60 }),
	};
	assert.equal(
		outsideSheet({ target: sheet, clientX: 20, clientY: 60 }, sheet),
		false,
	);
	assert.equal(
		outsideSheet({ target: sheet, clientX: 19, clientY: 60 }, sheet),
		true,
	);
	assert.equal(
		outsideSheet({ target: {}, clientX: 19, clientY: 60 }, sheet),
		false,
	);
});
