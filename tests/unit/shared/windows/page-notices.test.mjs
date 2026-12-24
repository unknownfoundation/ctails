import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindPageNotices,
	readPageNotices,
} from "../../../../src/shared/windows/page-notices.mjs";
import { openNoticePanel } from "../../../fixtures/shared/notice-panel.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

it("publishes the page’s live notice queue when the notice host is bound", (test) => {
	const panel = openNoticePanel();
	installBrowserGlobals(test, { document: panel.document });
	assert.equal(readPageNotices(), undefined);

	bindPageNotices();
	const notices = readPageNotices();
	notices.show({ owner: "storage", words: "Progress stays in this visit." });

	assert.equal(readPageNotices(), notices);
	assert.equal(panel.words.textContent, "Progress stays in this visit.");
	panel.drawFrame();
	panel.drawFrame();
	assert.equal(panel.status.textContent, "Progress stays in this visit.");
});
