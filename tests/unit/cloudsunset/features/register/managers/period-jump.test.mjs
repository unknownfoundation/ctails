import assert from "node:assert/strict";
import test from "node:test";
import { setupRegister } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("a tile goes to its named day and announces it", (t) => {
	const page = setupRegister(t);
	const button = page.find(".cell-press");
	assert.equal(button.hidden, false);
	page.emit(button, "click");
	assert.equal(page.select("when").value, "5");
	assert.equal(
		page.find('[aria-live="polite"]').textContent,
		"As of 6 Jan 2027",
	);
});

test("a tile beyond the window stops at the last selectable day", (t) => {
	const page = setupRegister(t);
	const button = page.find(".cell-press");
	button.dataset.to = "2027-01-14";
	page.emit(button, "click");
	assert.equal(page.select("when").value, "8");
});

test("the revealed button takes the real period count inside its hit target", (t) => {
	const page = setupRegister(t);
	const count = page.find(".cell-count");
	assert.equal(page.find(".cell-press .cell-count"), count);
});
