import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSourceAddressLabel as sourceAddressLabel } from "../../../../src/shared/sources/build-source-address-label.mjs";

const ADDRESS = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
const PATH = "docs.aws.amazon.com/…/features.html";

describe("address path", () => {
	it("is the address without its scheme, its query and its fragment, shortened between the host and the tail", () => {
		assert.equal(sourceAddressLabel(ADDRESS), PATH);
		assert.equal(sourceAddressLabel(ADDRESS + "?view=full#billing"), PATH);
		assert.equal(
			sourceAddressLabel("https://aws.amazon.com/efs/pricing/"),
			"aws.amazon.com/…/pricing/",
		);
		assert.equal(
			sourceAddressLabel("https://aws.amazon.com/efs/"),
			"aws.amazon.com/efs/",
		);
		assert.equal(
			sourceAddressLabel("https://docs.aws.amazon.com"),
			"docs.aws.amazon.com/",
		);
	});

	it("is nothing for a relative address or one that is no web address", () => {
		for (const href of [
			"../terms/index.html",
			"/efs/latest",
			"mailto:a@b.test",
			"",
			"not an address",
		]) {
			assert.equal(sourceAddressLabel(href), null, href);
		}
	});
});
