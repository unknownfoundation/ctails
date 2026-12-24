import assert from "node:assert/strict";
import test from "node:test";
import {
	ABOUT_RECORD,
	CHECKED_DAY,
	CHECKED_DAY_FIELD,
	ENTRIES,
	ENTRY_IDS_BY_ANCHOR,
	RENAMES,
	SCHEDULES,
	VERSIONS,
} from "../../../../src/cloudsunset/pages/read-register.mjs";

test("the checked register exposes the named record shelves and supported public aliases", () => {
	assert.match(CHECKED_DAY, /^\d{4}-\d{2}-\d{2}$/);
	assert.equal(CHECKED_DAY_FIELD, "cloudsunset/register.json#checked_on");
	assert.equal(ENTRY_IDS_BY_ANCHOR["sagemaker-ai-rename"], "sagemaker-rename");
	assert.equal(
		ENTRIES.some(({ id }) => id === "snowball-edge"),
		true,
	);
	assert.equal(
		RENAMES.some(({ id }) => id === "sagemaker-rename"),
		true,
	);
	assert.equal(
		VERSIONS.some(({ id }) => id === "aws-cli-v1"),
		true,
	);
	assert.equal(SCHEDULES[0].name, "Lambda runtimes");
	assert.equal(ABOUT_RECORD.name, "Cloud Sunset");
});
