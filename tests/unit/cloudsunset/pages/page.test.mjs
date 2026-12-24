import assert from "node:assert/strict";
import test from "node:test";
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";
import { renderPage } from "../../../../src/cloudsunset/pages/page.mjs";
import { CHECKED_DAY } from "../../../../src/cloudsunset/pages/read-register.mjs";
import { buildRegisterModel } from "../../../../src/cloudsunset/pages/register-model.mjs";
import { builtDocument } from "../../../support/built-document.mjs";

test("puts the register’s initial day and static reading controls in the public document", () => {
	const standing = buildRegisterModel(CHECKED_DAY);
	const html = renderPage(
		CHECKED_DAY,
		standing,
		standing.icons,
		{},
		PAGE_ASSETS,
	);
	const doc = builtDocument(html);
	assert.equal(
		JSON.parse(doc.getElementById("sunset-words").textContent).checkedOn,
		CHECKED_DAY,
	);
	assert.equal(doc.querySelector(".dial").hidden, true);
	assert.equal(doc.getElementById("about").open, true);
});
