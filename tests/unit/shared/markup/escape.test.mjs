import assert from "node:assert/strict";
import { it } from "node:test";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";

it("escapes the four characters that can change text or a double-quoted attribute", () => {
	assert.equal(
		formatHtmlText('"><tag> &amp;'),
		"&quot;&gt;&lt;tag&gt; &amp;amp;",
	);
	assert.equal(formatHtmlText("Reader's guide"), "Reader's guide");
});

it("writes zero and the empty string while refusing missing text", () => {
	assert.equal(formatHtmlText(0), "0");
	assert.equal(formatHtmlText(""), "");
	assert.throws(() => formatHtmlText(null), {
		message: "Missing text in HTML markup",
	});
	assert.throws(() => formatHtmlText(undefined), {
		message: "Missing text in HTML markup",
	});
});
