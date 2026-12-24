import assert from "node:assert/strict";
import test from "node:test";
import { buildDateDial } from "../../../../../src/cloudsunset/build/content/register-presentation.mjs";

const CLASS_DIAL_DATE_DATETIME_PATTERN =
	/class="dial-date" datetime="2027-01-02" data-now/;

test("the dial uses the selected day in the published window", () => {
	const dial = buildDateDial("2027-01-02");
	assert.equal(dial.dayText, "2 Jan 2027");
	assert.match(dial.date(), CLASS_DIAL_DATE_DATETIME_PATTERN);
});
