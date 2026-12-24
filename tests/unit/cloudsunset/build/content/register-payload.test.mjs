import assert from "node:assert/strict";
import test from "node:test";
import { formatRegisterPayload } from "../../../../../src/cloudsunset/build/content/register-payload.mjs";

test("includes the checked day and period boundaries in the words the page reads", () => {
	const text = formatRegisterPayload("2027-01-02", {
		groups: [
			{
				id: "ends-2027-01",
				first: "2027-01-01",
				last: "2027-03-31",
				label: "not shipped",
			},
		],
	});
	const value = JSON.parse(text);
	assert.deepEqual(
		{ checked: value.checkedOn, groups: value.groups },
		{
			checked: "2027-01-02",
			groups: [{ id: "ends-2027-01", first: "2027-01-01", last: "2027-03-31" }],
		},
	);
});
