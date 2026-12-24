import assert from "node:assert/strict";
import { it } from "node:test";
import { showPartError } from "../../../../src/cloudforest/adapters/notices.mjs";
import { writePageReload } from "../../../../src/cloudforest/adapters/page-lifecycle.mjs";
import { ForestPartError } from "../../../../src/cloudforest/adapters/parts.mjs";
import { applyScriptWords } from "../../../../src/cloudforest/shared/script-word-book.mjs";
import {
	bindPageNotices,
	readPageNotices,
} from "../../../../src/shared/windows/page-notices.mjs";
import { openNoticePanel } from "../../../fixtures/shared/notice-panel.mjs";

it("reports a refused part with its retry and other problems with the page reload", async (test) => {
	const panel = openNoticePanel();
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "location"));
	globalThis.document = panel.document;
	const reloaded = [];
	globalThis.location = { reload: () => reloaded.push("reload") };
	bindPageNotices();
	applyScriptWords({
		"notice.part": { one: "notice.part" },
		"notice.problem": { one: "notice.problem" },
	});
	const errors = [];
	test.mock.method(console, "error", (error) => errors.push(error));
	const retried = [];
	const owner = () => undefined;
	const retry = () => retried.push("retry");
	const part = new ForestPartError("refused");
	const problem = new Error("unexpected");
	showPartError(part, owner, retry);
	assert.equal(panel.words.dataset.label, "notice.part");
	assert.equal(panel.words.textContent, "notice.part");
	assert.equal(readPageNotices().hasNoticeFrom(owner), true);
	panel.retry.dispatchEvent(new Event("click"));
	await Promise.resolve();
	assert.deepEqual(retried, ["retry"]);
	showPartError(problem, owner, retry);
	assert.equal(panel.words.dataset.label, "notice.problem");
	assert.equal(panel.words.textContent, "notice.problem");
	assert.equal(readPageNotices().hasNoticeFrom(writePageReload), true);
	panel.retry.dispatchEvent(new Event("click"));
	await Promise.resolve();
	assert.deepEqual(reloaded, ["reload"]);
	assert.deepEqual(errors, [part, problem]);
});
