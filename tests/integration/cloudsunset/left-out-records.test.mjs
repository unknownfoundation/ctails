// A record that fails its schema, and every record that refers to one left out, is left out: the build goes on, names what it left out, and the page shows none of it.
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import {
	buildIsolatedSite,
	copyIsolatedSiteInputs,
} from "../../support/shared/isolated-site-build.mjs";
import {
	editDataRecord,
	readLeftOutBlock,
	readLeftOutFiles,
} from "../../support/shared/read-left-out-block.mjs";

const KIND_PATTERN = /kind/;
const BUILD_CLOUDSUNSET_RECORDS_LEFT_PATTERN =
	/^build: cloudsunset: \d+ records left out$/;

const SITE = "cloudsunset";

const editRecord = (scratch, name, edit) =>
	editDataRecord({ scratch, product: SITE, name, edit });

it("goes on without the records that fail their schema or refer to one left out, and shows none of them", (test) => {
	const scratch = buildTestScratch("sunset-left-out-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	const index = JSON.parse(
		readFileSync(join(scratch, "data", SITE, "register/index.json"), "utf8"),
	);
	const [{ id: anchoredId, anchor }] = index.anchors;
	// a required field is missing: the record, then the anchor of the index that names it
	editRecord(scratch, "register/renames.json", (renames) => {
		Reflect.deleteProperty(
			renames.find(({ id }) => id === anchoredId),
			"kind",
		);
	});
	// a field has the wrong type
	editRecord(scratch, "register/schedules.json", (schedules) => {
		schedules[0].name = 5;
	});
	editRecord(scratch, "register/entries.json", (entries) => {
		entries[0].note = "a note is a record";
	});
	// a bundled credit is broken: it is left out and the build goes on
	editRecord(scratch, "about/site.json", (about) => {
		Reflect.deleteProperty(about.assets[0], "licence");
	});
	const run = buildIsolatedSite(scratch, SITE);
	const files = readLeftOutFiles(scratch, SITE);
	assert.deepEqual(
		files["register/renames.json"].map(({ id }) => id),
		[anchoredId],
	);
	assert.match(files["register/renames.json"][0].error, KIND_PATTERN);
	assert.deepEqual(files["register/index.json"], [
		{ id: anchor, followed: [anchoredId] },
	]);
	assert.equal(files["register/schedules.json"].length, 1);
	assert.equal(files["register/entries.json"].length, 1);
	assert.equal(files["about/site.json.assets"].length, 1);
	const block = readLeftOutBlock(run.stdout);
	assert.equal(
		block.filter((line) => BUILD_CLOUDSUNSET_RECORDS_LEFT_PATTERN.test(line))
			.length,
		1,
	);
	assert.equal(
		block.at(-1),
		"build: report reports/build/left-out-records.json",
	);
	const page = readFileSync(
		join(scratch, "dist/cloudsunset/index.html"),
		"utf8",
	);
	assert.equal(page.includes(`id="${anchoredId}"`), false);
	assert.equal(page.includes(`#${anchor}`), false);
});
