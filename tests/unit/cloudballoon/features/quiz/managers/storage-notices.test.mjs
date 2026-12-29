import assert from "node:assert/strict";
import { it } from "node:test";
import { bindPageNotices } from "../../../../../../src/shared/windows/page-notices.mjs";
import {
	showLostAnswersNotice,
	showStorageUnavailableNotice,
} from "../../../../../../src/cloudballoon/features/quiz/managers/storage-notices.mjs";
import {
	supplyGlobals,
	supplyQuizDocument,
} from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import { openNoticePanel } from "../../../../../fixtures/shared/notice-panel.mjs";
import { madePage } from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";

const LOST = "Your earlier answers were lost.";

const UNAVAILABLE = "This browser cannot keep your answers.";

const openNotices = (test) => {
	const panel = openNoticePanel();
	supplyQuizDocument(test, {
		words: { "notice.lost": LOST, "notice.unavailable": UNAVAILABLE },
	});
	supplyGlobals(test, { document: panel.document });
	bindPageNotices();
	return panel;
};

it("shows the requested storage notice without displacing Setup", async () => {
	for (const [notice, label] of [
		["progress-lost", "notice.lost"],
		["storage-unavailable", "notice.unavailable"],
	]) {
		const page = madePage(`?screen=setup&notice=${notice}`);
		await page.ready;
		assert.equal(page.set.open, true);
		assert.equal(page.notice().label, label);
	}
});

it("tells the visitor that saved answers were lost, or that this browser cannot keep any", (test) => {
	const panel = openNotices(test);

	showLostAnswersNotice();
	assert.equal(panel.words.textContent, LOST);

	showStorageUnavailableNotice();
	assert.equal(panel.words.textContent, UNAVAILABLE);
});

it("shows no notice when the review address names an unknown one", async () => {
	const page = madePage("?screen=home&notice=unknown");
	await page.ready;
	assert.equal(page.notice(), null);
});
