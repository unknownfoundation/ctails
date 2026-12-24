import assert from "node:assert/strict";
import test from "node:test";
import { formatRegisterPayload } from "../../../../../src/cloudsunset/build/content/register-payload.mjs";

test("serializes end dates in order and includes the checked day in the words the page reads", () => {
	const text = formatRegisterPayload("2027-01-02", {
		datedEnds: ["2027-01-04", "2027-01-03"],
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
		{ checked: value.checkedOn, ends: value.ends_all, groups: value.groups },
		{
			checked: "2027-01-02",
			ends: ["2027-01-03", "2027-01-04"],
			groups: [{ id: "ends-2027-01", first: "2027-01-01", last: "2027-03-31" }],
		},
	);
});
