import assert from "node:assert/strict";
import { it } from "node:test";
import { bindPageNotices } from "../../../../../../src/shared/windows/page-notices.mjs";
import {
	showLostAnswersNotice,
	showReviewStorageNotices,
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

const openNotices = (test, query = "") => {
	const panel = openNoticePanel();
	supplyQuizDocument(test, {
		query,
		words: { "notice.lost": LOST, "notice.unavailable": UNAVAILABLE },
	});
	supplyGlobals(test, { document: panel.document });
	bindPageNotices();
	return panel;
};

it("shows the requested storage notice without displacing Setup", async () => {
	for (const [notice, label] of [
		["1", "notice.lost"],
		["unavailable", "notice.unavailable"],
	]) {
		const page = madePage(`?state=setup&notice=${notice}`);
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

it("shows only the notice the review address names", (test) => {
	for (const [notice, words] of [
		["1", LOST],
		["unavailable", UNAVAILABLE],
		["other", ""],
	]) {
		const panel = openNotices(test, `notice=${notice}`);

		showReviewStorageNotices();

		assert.equal(panel.words.textContent, words, notice);
	}
});
