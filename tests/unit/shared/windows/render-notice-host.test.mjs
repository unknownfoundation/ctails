import assert from "node:assert/strict";
import { it } from "node:test";
import { renderNoticeHost } from "../../../../src/shared/windows/render-notice-host.mjs";
import {
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";

it("renders raw notice words as text and keeps quote marks inside the close label", () => {
	const html = renderNoticeHost((key) => {
		if (key === "common.close") return 'Close "alert" & continue';
		return key === "notice.retry" ? "Retry <later> & wait" : "OK";
	});
	const [retry, close, acknowledge] = listElements(html, "button");
	assert.equal(readTextContent(retry), "Retry <later> & wait");
	assert.equal(close.attributes["aria-label"], 'Close "alert" & continue');
	assert.equal(readTextContent(acknowledge), "OK");
	assert.deepEqual(listElements(html, "later"), []);
});
