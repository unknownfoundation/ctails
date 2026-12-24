import assert from "node:assert/strict";
import test from "node:test";
import {
	renderDay,
	renderMonthRange,
} from "../../../../../src/cloudsunset/build/templates/date-text.mjs";

test("puts the supplied field and exact calendar date on a day", () => {
	assert.equal(
		renderDay("2027-01-04", "register#sample.key_day"),
		'<time data-field="register#sample.key_day" datetime="2027-01-04">4 Jan 2027</time>',
	);
});

test("names both years only when a range crosses a year", () => {
	assert.deepEqual(
		[
			renderMonthRange("2027-01-04", "2027-01-20"),
			renderMonthRange("2027-01-04", "2027-03-01"),
			renderMonthRange("2027-12-28", "2028-01-04"),
		],
		[
			'<time datetime="2027-01">Jan 2027</time>',
			'<time datetime="2027-01">Jan</time>\u2060–\u2060<time datetime="2027-03">Mar 2027</time>',
			'<time datetime="2027-12">Dec 2027</time>\u2060–\u2060<time datetime="2028-01">Jan 2028</time>',
		],
	);
});
