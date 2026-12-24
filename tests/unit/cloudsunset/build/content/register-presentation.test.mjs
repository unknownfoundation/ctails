import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { buildRegisterModel } from "../../../../../src/cloudsunset/build/content/register-model.mjs";
import { buildRegisterPagePresentation } from "../../../../../src/cloudsunset/build/content/register-presentation.mjs";
import { readFamilySourcePath } from "../../../../../src/shared/build/places.mjs";

const CLASS_DIAL_DATE_DATETIME_PATTERN =
	/class="dial-date" datetime="2027-01-02" data-now/;

test("the dial uses the selected day in the published window", () => {
	const day = "2027-01-02";
	const { dial } = buildRegisterPagePresentation(
		buildRegisterModel(day),
		day,
		join(readFamilySourcePath(), "assets/logos"),
	);
	assert.equal(dial.dayText, "2 Jan 2027");
	assert.match(dial.date(), CLASS_DIAL_DATE_DATETIME_PATTERN);
});
