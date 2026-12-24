import assert from "node:assert/strict";
import { it } from "node:test";
import { hasAnimationSupport } from "../../../../../../src/cloudforest/features/table/views/element-motion.mjs";

it("recognizes an element that supports browser animations", () => {
	assert.equal(hasAnimationSupport({ animate: () => undefined }), true);
});

it("recognizes an element without browser animation support", () => {
	assert.equal(hasAnimationSupport({}), false);
});
