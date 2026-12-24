import assert from "node:assert/strict";
import test from "node:test";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { checkedDay } from "../../../../../src/cloudsunset/build/content/read-register.mjs";
import { buildRegisterModel } from "../../../../../src/cloudsunset/build/content/register-model.mjs";
import { buildRegisterPagePresentation } from "../../../../../src/cloudsunset/build/content/register-presentation.mjs";
import { renderPage } from "../../../../../src/cloudsunset/build/templates/page.mjs";
import { buildFootPresentation } from "../../../../../src/shared/build/foot.mjs";
import { readBarMarkup } from "../../../../../src/shared/build/render-bar.mjs";
import { builtDocument } from "../../../../fixtures/shared/built-document.mjs";

test("puts the register’s initial day, static reading controls and five group meanings in the public document", () => {
	const standing = buildRegisterModel(checkedDay);
	const html = renderPage({
		presentation: buildRegisterPagePresentation(
			standing,
			checkedDay,
			PAGE_ASSETS.logos,
		),
		buildStamp: {},
		navigation: {
			bar: readBarMarkup("cloudsunset", PAGE_ASSETS.bar),
			foot: buildFootPresentation({ templatePath: PAGE_ASSETS.foot }),
		},
	});
	const doc = builtDocument(html);
	assert.equal(
		JSON.parse(doc.getElementById("sunset-words").textContent).checkedOn,
		checkedDay,
	);
	assert.equal(doc.querySelector(".dial").hidden, true);
	const slider = doc.querySelector(".dial input");
	assert.equal(slider.getAttribute("type"), "range");
	assert.equal(slider.getAttribute("min"), "0");
	assert.equal(slider.getAttribute("step"), "1");
	assert.equal(doc.getElementById("about").open, true);
	assert.equal(doc.querySelectorAll(".section-head").length, 5);
	assert.deepEqual(
		Object.fromEntries(
			doc
				.querySelectorAll(".section-head")
				.map((head) => [
					head.querySelector("h2").textContent.trim(),
					head.querySelector(".section-meaning").textContent.trim(),
				]),
		),
		{
			"End date set": "Works until the date, then stops.",
			Ended: "It no longer works.",
			"No new customers":
				"Runs for existing customers and gets no new features. No end date yet.",
			Renamed: "The same service under a new name.",
			"Version deadlines":
				"Deadlines for each version in this list. After a Lambda runtime’s date, AWS may stop its security patches and support. AWS can move a date, so check its page before you plan.",
		},
	);
});
