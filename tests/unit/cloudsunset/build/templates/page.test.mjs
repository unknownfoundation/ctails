import assert from "node:assert/strict";
import test from "node:test";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { renderPage } from "../../../../../src/cloudsunset/build/templates/page.mjs";
import { checkedDay } from "../../../../../src/cloudsunset/build/content/read-register.mjs";
import { buildRegisterModel } from "../../../../../src/cloudsunset/build/content/register-model.mjs";
import { builtDocument } from "../../../../fixtures/shared/built-document.mjs";

test("puts the register’s initial day and static reading controls in the public document", () => {
	const standing = buildRegisterModel(checkedDay);
	const html = renderPage({
		checkedOn: checkedDay,
		standing,
		icons: standing.icons,
		buildStamp: {},
		pageAssets: PAGE_ASSETS,
	});
	const doc = builtDocument(html);
	assert.equal(
		JSON.parse(doc.getElementById("sunset-words").textContent).checkedOn,
		checkedDay,
	);
	assert.equal(doc.querySelector(".dial").hidden, true);
	assert.equal(doc.getElementById("about").open, true);
});
