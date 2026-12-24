import assert from "node:assert/strict";
import test from "node:test";
import {
	paintDateAnnotations,
	paintNextEmpty,
	paintPeriodLabel,
	paintPeriodTile,
	paintPlateUrgency,
	paintSelectedDay,
} from "../../../../../../src/cloudsunset/features/register/views/selected-day.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the rewritten day and its spoken source refer to the same calendar day", (t) => {
	const page = registerFixture(t);
	const root = page.document.documentElement;
	const time = page.find("time");
	const input = page.select("when");
	const backButton = page.select("back");
	paintSelectedDay(
		{ root, input, backButton, times: [{ time, fillDay: true }] },
		{ text: "5 Jan", day: "2027-01-05", moved: true },
	);
	assert.deepEqual(
		[
			time.textContent,
			time.dateTime,
			input.getAttribute("aria-valuetext"),
			backButton.disabled,
		],
		["5 Jan", "2027-01-05", "5 Jan", false],
	);
	assert.deepEqual(JSON.parse(time.parentElement.dataset.labelFill), {
		date: { day: "2027-01-05" },
	});
	assert.equal(root.hasAttribute("data-moved"), true);
});

test("the dated row draws the supplied date word, label and urgency", (t) => {
	const page = registerFixture(t);
	const element = page.select("old-service");
	const label = element.querySelector(".date-label");
	paintDateAnnotations([
		{
			binding: { element, label, days: element.querySelector(".days-left") },
			daysText: "",
			urgency: "set",
			labelText: "ended",
			labelKey: "status.ended",
		},
	]);
	assert.deepEqual(
		[element.dataset.soon, label.textContent, label.dataset.label],
		["set", "ended", "status.ended"],
	);
});

test("the empty Next to go line follows the supplied visibility", (t) => {
	const page = registerFixture(t);
	const empty = page.find(".next-none");
	assert.equal(empty.hidden, true);
	paintNextEmpty(empty, true);
	assert.equal(empty.hidden, false);
});

test("a passed period tile draws the supplied word and urgency", (t) => {
	const page = registerFixture(t);
	const element = page.find(".cell");
	const verb = element.querySelector(".cell-in");
	paintPeriodTile(
		{ element, verb },
		{
			passed: true,
			urgency: "set",
			label: "ended in",
			labelKey: "group.ended",
		},
	);
	assert.deepEqual(
		[
			element.hasAttribute("data-passed"),
			element.dataset.soon,
			verb.textContent,
			verb.dataset.label,
		],
		[true, "set", "ended in", "group.ended"],
	);
});

test("a quarter’s plate carries the supplied urgency", (t) => {
	const page = registerFixture(t);
	const element = page.select("ends-january");
	paintPlateUrgency({ element }, "near");
	assert.equal(element.dataset.soon, "near");
});

test("a passed first period restores the authored label markup", (t) => {
	const page = registerFixture(t);
	const label = page.find(".cell-when");
	paintPeriodLabel(label, { text: "January" });
	assert.equal(label.textContent, "January");
	paintPeriodLabel(label, { markup: "<time>March</time>" });
	assert.equal(label.querySelector("time").textContent, "March");
});
