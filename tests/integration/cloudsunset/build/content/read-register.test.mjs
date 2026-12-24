import assert from "node:assert/strict";
import test from "node:test";
import {
	aboutRecord,
	checkedDay,
	checkedDayField,
	entries,
	entryIdsByAnchor,
	renames,
	schedules,
	versions,
} from "../../../../../src/cloudsunset/build/content/read-register.mjs";

const CHECKED_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

test("the checked register exposes the named record shelves and supported public aliases", () => {
	assert.match(checkedDay, CHECKED_DAY_PATTERN);
	assert.equal(checkedDayField, "cloudsunset/register.json#checked_on");
	assert.equal(entryIdsByAnchor["sagemaker-ai-rename"], "sagemaker-rename");
	assert.equal(
		entries.some(({ id }) => id === "snowball-edge"),
		true,
	);
	assert.equal(
		renames.some(({ id }) => id === "sagemaker-rename"),
		true,
	);
	assert.equal(
		versions.some(({ id }) => id === "aws-cli-v1"),
		true,
	);
	assert.equal(schedules[0].name, "Lambda runtimes");
	assert.equal(aboutRecord.name, "Cloud Sunset");
});
