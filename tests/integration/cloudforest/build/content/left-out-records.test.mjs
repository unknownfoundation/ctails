// A record that fails its schema, and every record that refers to one left out, is left out: the build goes on, names what it left out, and deals no card of it.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import {
	buildIsolatedSite,
	copyIsolatedSiteInputs,
} from "../../../../support/shared/isolated-site-build.mjs";
import {
	editDataRecord,
	readLeftOutBlock,
	readLeftOutFiles,
} from "../../../../support/shared/read-left-out-block.mjs";

const BUILD_CLOUDFOREST_RECORDS_LEFT_PATTERN =
	/^build: cloudforest: \d+ records left out$/;

const SITE = "cloudforest";

const editRecord = (scratch, name, edit) =>
	editDataRecord({ scratch, product: SITE, name, edit });
const readRecord = (scratch, name) =>
	JSON.parse(readFileSync(join(scratch, "data", SITE, name), "utf8"));

it("goes on without the records that fail their schema or refer to one left out, and deals no card of them", (test) => {
	const scratch = buildTestScratch("forest-left-out-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	const [place, laterPlace] = readRecord(scratch, "deck/places.json");
	const firstOfPlace = place.first;
	// a required field is missing: the page, then the card that stands on it, and the place that begins with the card
	editRecord(scratch, "deck/pages.json", (pages) => {
		Reflect.deleteProperty(
			pages.find(({ id }) => id === firstOfPlace),
			"answer",
		);
	});
	// a field has the wrong type
	editRecord(scratch, "deck/cards.json", (dealtCards) => {
		dealtCards.find(({ area }) => area === "databases").hasClue = "yes";
	});
	editRecord(scratch, "setup/names.json", (names) => {
		names[3].sourceIndex = "third";
	});
	// a record of a deck file lacks a field its schema requires
	editRecord(scratch, "deck/places.json", (places) => {
		Reflect.deleteProperty(
			places.find(({ first }) => first === laterPlace.first),
			"rank",
		);
	});
	editRecord(scratch, "about/credits.json", (credits) => {
		Reflect.deleteProperty(credits.assets[0], "licence");
	});
	const run = buildIsolatedSite(scratch, SITE);
	const files = readLeftOutFiles(scratch, SITE);
	assert.deepEqual(
		files["deck/pages.json"].map(({ id }) => id),
		[`page ${firstOfPlace}`],
	);
	const cards = files["deck/cards.json"];
	assert.ok(cards.length > 2, "the cards of the area follow");
	assert.deepEqual(
		cards.find(({ id }) => id === `card ${firstOfPlace}`).followed,
		[`page ${firstOfPlace}`],
	);
	assert.ok(
		files["deck/areas.json"].some(({ followed }) =>
			followed?.includes(`card ${firstOfPlace}`),
		),
		"the area that lists the card is left out with it",
	);
	assert.ok(files["deck/places.json"].length >= 2);
	assert.equal(files["setup/names.json"].length, 1);
	assert.equal(
		files["about/credits.json.assets"]?.length,
		1,
		JSON.stringify(Object.keys(files)),
	);
	const block = readLeftOutBlock(run.stdout);
	assert.equal(
		block.filter((line) => BUILD_CLOUDFOREST_RECORDS_LEFT_PATTERN.test(line))
			.length,
		1,
	);
	assert.equal(
		block.at(-1),
		"build: report reports/build/left-out-records.json",
	);
	const parts = readdirSync(join(scratch, "dist/cloudforest/parts"));
	assert.ok(parts.some((name) => name.startsWith("parts.")));
	assert.ok(existsSync(join(scratch, "dist/cloudforest/index.html")));
});

it("goes on when the card of a review setting is left out, skips the review state that names it and reports it", (test) => {
	const scratch = buildTestScratch("forest-review-left-out-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	const reviewed = "elastic-load-balancing/definition-1#name-to-job";
	editRecord(scratch, "deck/pages.json", (pages) => {
		Reflect.deleteProperty(
			pages.find(({ id }) => id === reviewed),
			"answer",
		);
	});
	const run = buildIsolatedSite(scratch, SITE);
	const files = readLeftOutFiles(scratch, SITE);
	// the area of the card is left out, so each review face of the area is skipped
	assert.deepEqual(
		files["config/site.mjs cardReviews.faces"].find(({ id }) => id === "long"),
		{ id: "long", followed: [`card ${reviewed}`] },
	);
	assert.ok(
		files["deck/cards.json"].some(({ id }) => id === `card ${reviewed}`),
	);
	assert.ok(
		readLeftOutBlock(run.stdout).some((line) =>
			line.includes("cloudforest config/site.mjs cardReviews.faces long"),
		),
	);
});
