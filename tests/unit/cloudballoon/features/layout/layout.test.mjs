import assert from "node:assert/strict";
import { it } from "node:test";
import { readEntranceCloud } from "../../../../../src/cloudballoon/features/layout/layout.mjs";

it("selects only the ending cloud of the entrance that is rendered", () => {
	const phone = {};
	const desktop = {};
	const reads = [];
	let isDesktop = false;
	const entrance = {
		isDesktopEntranceVisible: () => isDesktop,
		readDesktopEntranceCloud() {
			reads.push("desktop");
			return desktop;
		},
		readPhoneEntranceCloud() {
			reads.push("phone");
			return phone;
		},
	};

	assert.equal(readEntranceCloud(entrance), phone);
	isDesktop = true;
	assert.equal(readEntranceCloud(entrance), desktop);
	assert.deepEqual(reads, ["phone", "desktop"]);
});
