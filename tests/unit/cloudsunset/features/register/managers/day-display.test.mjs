import assert from "node:assert/strict";
import test from "node:test";
import {
	bindDayScene,
	showDayProjection,
	showOpeningDay,
	showRegisterDay,
} from "../../../../../../src/cloudsunset/features/register/managers/day-display.mjs";
import { setupRegister } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

const ENDED_PATTERN = /ended/;

test("a displayed day paints counts before handing the scene continuous values", (t) => {
	const page = setupRegister(t);
	const observed = [];
	bindDayScene((ahead, total, share) =>
		observed.push([
			ahead,
			total,
			share,
			page.properties.get("--now-position"),
			page.find('[data-count="gone"]').textContent,
		]),
	);
	showDayProjection(4);
	assert.deepEqual(observed, [[1, 2, 0.5, "0.5000", "1"]]);
});

test("returning to the checked day restores its label on the dial", (t) => {
	const page = setupRegister(t);
	showRegisterDay(4);
	showRegisterDay(1);
	assert.deepEqual(
		[
			page.select("when").getAttribute("aria-valuetext"),
			page.select("back").disabled,
		],
		["2 Jan 2027", true],
	);
});

test("the dial’s time displays the selected day by name and ISO date", (t) => {
	const page = setupRegister(t);
	showRegisterDay(4);
	const time = page.find("[data-now]");
	assert.deepEqual(
		[time.textContent, time.dateTime],
		["5 Jan 2027", "2027-01-05"],
	);
});

test("the selected day supplies date metadata only for the gone tile's label", (t) => {
	const page = setupRegister(t);
	showRegisterDay(4);
	assert.deepEqual(JSON.parse(page.find(".gone-date").dataset.labelFill), {
		date: { day: "2027-01-05" },
	});
	assert.equal(page.select("plate").dataset.labelFill, undefined);
});

test("a press on Back announces the checked day", (t) => {
	const page = setupRegister(t);
	showRegisterDay(4);
	const line = page.document.body.firstElementChild;
	assert.equal(line.textContent, "");
	page.emit(page.select("back"), "click");
	assert.equal(line.textContent, "As of 2 Jan 2027");
});

test("opening an addressed day paints its labels, counts and groups in place", (t) => {
	const page = setupRegister(t);
	page.select("when").value = "4";
	showOpeningDay();
	assert.equal(
		page.select("old-service").closest(".gone-by"),
		page.find(".gone-by"),
	);
	assert.equal(page.find("#old-service .date-label").textContent, "ended");
	assert.match(
		decodeURIComponent(
			page.find("#old-service [data-web-search]").getAttribute("href"),
		),
		ENDED_PATTERN,
	);
	assert.equal(page.find(".next-none").hidden, true);
	assert.equal(page.find(".cell-count").textContent, "1");
	assert.equal(page.find(".cell-when").textContent, "Jan 2027");
	assert.equal(page.select("ends-january").dataset.soon, "near");
});

test("moving to the final deadline shows that there are no next entries", (t) => {
	const page = setupRegister(t);
	showRegisterDay(5);
	assert.equal(page.select("when").value, "5");
	assert.equal(page.find(".next-none").hidden, false);
	assert.equal(
		page.select("new-service").closest(".gone-by"),
		page.find(".gone-by"),
	);
});

test("a two-step move updates which entries and end descriptions are visible", (t) => {
	const page = setupRegister(t);
	const state = [];
	bindDayScene((ahead) => state.push(ahead));
	showRegisterDay(1);
	const days = page.find("#old-service .days-left");
	assert.equal(days.textContent, "2 days");
	assert.deepEqual(JSON.parse(days.dataset.labelFill), { n: 2 });
	state.length = 0;
	showRegisterDay(2);
	assert.equal(page.find(".next-none").hidden, true);
	assert.equal(days.textContent, "one day");
	assert.equal(days.dataset.label, "days.left");
	assert.deepEqual(JSON.parse(days.dataset.labelFill), { n: 1 });
	assert.deepEqual(state, [2]);
	showRegisterDay(4);
	assert.equal(days.textContent, "");
	assert.equal(days.dataset.label, undefined);
	assert.equal(days.dataset.labelFill, undefined);
});
