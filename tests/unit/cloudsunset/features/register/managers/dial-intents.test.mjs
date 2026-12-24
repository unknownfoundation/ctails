import { DRAG_MIN_PX } from "../../../../../../src/cloudsunset/features/register/config/register-layout.mjs";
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

test("a new dial can preview its day while a previous dial still has a frame queued", (t) => {
	const previous = setupRegister(t);
	previous.emit(previous.select("when"), "input");
	assert.equal(previous.frames.length, 1);
	const next = setupRegister(t);
	const dial = next.select("when");
	dial.value = "4";
	next.emit(dial, "input");
	assert.equal(next.frames.length, 1);
	next.frames.shift()();
	assert.equal(dial.getAttribute("aria-valuetext"), "5 Jan 2027");
});

test("a previous dial's pointer press cannot hold a newly bound dial", (t) => {
	const previous = setupRegister(t);
	previous.emit(previous.select("when"), "pointerdown", { clientX: 20 });
	const next = setupRegister(t);
	next.emit(next.select("when"), "pointermove", { clientX: 32 });
	assert.equal(
		next.document.documentElement.classList.contains("is-held"),
		false,
	);
});

test("the date dial keeps its three-pixel drag threshold", () => {
	assert.equal(DRAG_MIN_PX, 3);
});
