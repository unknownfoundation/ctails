// expresses cloud visibility as the discrete CSS state.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintCloudVisibility } from "../../../../../../src/cloudforest/features/table/views/stump-cloud.mjs";

it("expresses cloud visibility as the discrete CSS state", () => {
	const attrs = [];
	const cloud = { toggleAttribute: (...args) => attrs.push(args) };
	paintCloudVisibility(cloud, false);
	paintCloudVisibility(cloud, true);
	assert.deepEqual(attrs, [
		["data-cloud-hidden", true],
		["data-cloud-hidden", false],
	]);
});
