import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../support/cloudballoon/startup-fixture.mjs";

it("shows the requested storage notice without displacing Setup", async () => {
	for (const [notice, label] of [
		["1", "notice.lost"],
		["unavailable", "notice.unavailable"],
	]) {
		const page = madePage("?state=setup&notice=" + notice);
		await page.ready;
		assert.equal(page.set.open, true);
		assert.equal(page.notice().label, label);
	}
});
