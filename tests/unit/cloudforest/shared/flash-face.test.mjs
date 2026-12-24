// Flash lowers the supplied point value into the existing card corner.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderFlashFace } from "../../../../src/cloudforest/shared/flash-face.mjs";

it("replaces the physical rank with point worth and drops the stale ID", () => {
	assert.equal(
		renderFlashFace({
			face: '<span data-id="old"><b class="rank">7</b></span>',
			worth: 12,
			attributes: ' data-points="12"',
			requiredCornerId: "slot",
		}),
		'<span><b class="rank worth" data-points="12">12</b></span>',
	);
});
