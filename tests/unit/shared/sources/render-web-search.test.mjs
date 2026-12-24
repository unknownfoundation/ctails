import assert from "node:assert/strict";
import { it } from "node:test";
import { renderWebSearch } from "../../../../src/shared/sources/render-web-search.mjs";
import { buildWebSearchLink } from "../../../../src/shared/sources/web-search.mjs";
import { readFamilyWord as word } from "../../../../src/shared/build/words.mjs";
import {
	formatHtmlText,
	listElements,
} from "../../../support/shared/read-family-markup.mjs";

import {
	answer,
	entry,
	section,
} from "../../../fixtures/shared/web-search-subjects.mjs";

const SEARCH_WEB_PATTERN = />Search the web</;

it("names the displayed subject and new tab on a native link", () => {
	for (const [subject, expected] of [
		[answer, "Search the web about the question: Which fits?"],
		[section, "Search the web about Storage"],
		[entry, "Search the web about Old name"],
	]) {
		const html = renderWebSearch({
			link: buildWebSearchLink(subject, subject, word),
			escape: formatHtmlText,
		});
		const link = listElements(html, "a")[0];
		assert.equal(link.attributes.target, "_blank");
		assert.equal(link.attributes.rel, "noopener noreferrer");
		assert.equal(
			link.attributes["aria-label"],
			`${expected} (opens a new tab)`,
		);
		assert.equal(link.attributes.tabindex, undefined);
		assert.match(html, SEARCH_WEB_PATTERN);
	}
});
