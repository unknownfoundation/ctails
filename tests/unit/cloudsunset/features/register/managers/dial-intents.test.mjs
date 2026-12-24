import assert from "node:assert/strict";
import test from "node:test";
import { setupRegister } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("a held change updates display on a single frame and regroups on release", (t) => {
	const page = setupRegister(t);
	const input = page.select("when");
	input.value = "4";
	page.emit(input, "input");
	page.emit(input, "input");
	assert.equal(page.frames.length, 1);
	page.frames.shift()();
	assert.equal(input.getAttribute("aria-valuetext"), "5 Jan 2027");
	assert.equal(
		page.select("old-service").closest(".entry-group").id,
		"ends-january",
	);
	page.emit(input, "change");
	assert.equal(
		page.select("old-service").closest(".gone-by"),
		page.find(".gone-by"),
	);
});

test("the pointer threshold changes the held appearance once exceeded", (t) => {
	const page = setupRegister(t);
	const input = page.select("when");
	const root = page.document.documentElement;
	page.emit(input, "pointerdown", { clientX: 20 });
	page.emit(input, "pointermove", { clientX: 23 });
	assert.equal(root.classList.contains("is-held"), false);
	page.emit(input, "pointermove", { clientX: 24 });
	assert.equal(root.classList.contains("is-held"), true);
	page.emit(input, "pointercancel");
	assert.equal(root.classList.contains("is-held"), false);
});

test("the Checked day button restores the dial and focus", (t) => {
	const page = setupRegister(t);
	page.select("when").value = "4";
	page.emit(page.select("back"), "click");
	assert.equal(page.select("when").value, "1");
	assert.equal(page.document.activeElement, page.select("when"));
});

test("a cancelled drag cannot hold the dial again without a new press", (t) => {
	const page = setupRegister(t);
	const input = page.select("when");
	page.emit(input, "pointerdown", { clientX: 20 });
	page.emit(input, "pointercancel");
	page.emit(input, "pointermove", { clientX: 32 });
	assert.equal(
		page.document.documentElement.classList.contains("is-held"),
		false,
	);
});
