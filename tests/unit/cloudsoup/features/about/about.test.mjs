import assert from "node:assert/strict";
import { it } from "node:test";
import { bindAbout } from "../../../../../src/cloudsoup/features/about/about.mjs";
import { mountReference } from "../../../../support/cloudsoup/mount-reference.mjs";

it("opens the addressed sheet and focuses its heading", (context) => {
	const { document, page } = mountReference(context);
	const about = bindAbout(page, () => {});
	assert.equal(about.isOpen(), false);
	about.openFromAddress("#about-heading", false);
	assert.equal(about.isOpen(), true);
	assert.equal(document.activeElement.id, "about-heading");
});

it("returns native focus to the About opener when the sheet closes", async (context) => {
	const { document, page, pending } = mountReference(context);
	const about = bindAbout(page, () => {});
	const opener = document.querySelector(".about-open");
	opener.emit("click");
	assert.equal(about.isOpen(), true);
	document.getElementById("about").close();
	await Promise.all(pending);
	assert.equal(document.activeElement, opener);
});
