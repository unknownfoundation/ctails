// A record that fails its schema, and every record that refers to one left out, is left out: the build goes on, names what it left out, and the page offers none of it.
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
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

const NAME_PATTERN = /name/;
const BUILD_CLOUDBALLOON_RECORDS_LEFT_PATTERN =
	/^build: cloudballoon: \d+ records left out$/;
const AREAS_PATTERN = /^areas\//;

const SITE = "cloudballoon";
const INLINE_CATALOGUE =
	/<script type="application\/json" id="catalogue">(.*?)<\/script>/;

const editRecord = (scratch, name, edit) =>
	editDataRecord({ scratch, product: SITE, name, edit });
const readOfferedQuestionIds = (page) => {
	const { areaIds } = JSON.parse(INLINE_CATALOGUE.exec(page)[1]);
	return Object.values(
		JSON.parse(gunzipSync(Buffer.from(atob(areaIds), "latin1")).toString()),
	).flat();
};

it("goes on without the records that fail their schema or refer to one left out, and offers no question of them", (test) => {
	const scratch = buildTestScratch("balloon-left-out-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	// a required field is missing: the service, and the questions that draw on it
	editRecord(scratch, "cards/services.json", (services) => {
		Reflect.deleteProperty(
			services.find(({ key }) => key === "storage/amazon-efs"),
			"name",
		);
	});
	// a field has the wrong type
	editRecord(scratch, "areas/networking.json", (area) => {
		area.questions[0].ask = 5;
	});
	// a question names a service group the catalogue lacks
	editRecord(scratch, "areas/compute.json", (area) => {
		area.questions[0].group = "no-such-group";
	});
	// a bundled credit is broken: it is left out and the build goes on
	editRecord(scratch, "about.json", (about) => {
		Reflect.deleteProperty(about.assets[0], "licence");
	});
	const run = buildIsolatedSite(scratch, SITE);
	const files = readLeftOutFiles(scratch, SITE);
	assert.deepEqual(
		files["cards/services.json"].map(({ id }) => id),
		["storage/amazon-efs"],
	);
	assert.match(files["cards/services.json"][0].error, NAME_PATTERN);
	assert.ok(files["areas/networking.json.questions"].length >= 1);
	assert.ok(
		files["areas/compute.json.questions"].some(({ followed }) =>
			followed?.includes("group no-such-group"),
		),
	);
	assert.equal(files["about.json.assets"].length, 1);
	// a review state that names a question left out is skipped, and the report names it
	assert.ok(
		files["review-cases.mjs reviewIds"].some(({ followed }) =>
			followed?.some((id) => id.startsWith("amazon-efs")),
		),
	);
	// a question and a quiz that draw on the left-out service are left out with it
	assert.ok(
		files["areas/storage.json.questions"].some(({ followed }) =>
			followed?.includes("storage/amazon-efs"),
		),
	);
	assert.ok(
		files["catalogue.json.quizzes"].some(({ followed }) =>
			followed?.includes("storage/amazon-efs"),
		),
	);
	const block = readLeftOutBlock(run.stdout);
	assert.equal(
		block.filter((line) => BUILD_CLOUDBALLOON_RECORDS_LEFT_PATTERN.test(line))
			.length,
		1,
	);
	assert.equal(
		block.at(-1),
		"build: report reports/build/left-out-records.json",
	);
	const page = readFileSync(
		join(scratch, "dist/cloudballoon/index.html"),
		"utf8",
	);
	const offered = new Set(readOfferedQuestionIds(page));
	for (const [file, left] of Object.entries(files))
		if (AREAS_PATTERN.test(file))
			for (const { id } of left)
				assert.equal(offered.has(id), false, `${id} is offered`);
	assert.ok(offered.size > 0, "the questions that hold are still offered");
});
