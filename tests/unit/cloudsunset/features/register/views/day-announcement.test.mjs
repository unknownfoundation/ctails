import assert from "node:assert/strict";
import test from "node:test";
import { setupRegister } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the spoken line updates after the reader presses a period tile", (t) => {
	const page = setupRegister(t);
	const announcement = page.document.body.firstElementChild;
	assert.equal(announcement.textContent, "");
	page.emit(page.find(".cell-press"), "click");
	assert.equal(announcement.textContent, "As of 6 Jan 2027");
});
