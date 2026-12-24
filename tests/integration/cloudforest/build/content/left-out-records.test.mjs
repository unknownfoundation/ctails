// The build reports failed records and their dependent cards, with surviving area cards still available.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import {
	buildLeftOutReceipt,
	editDataRecord,
} from "../../../../support/shared/build-left-out-receipt.mjs";
import { copyIsolatedSiteInputs } from "../../../../support/shared/isolated-site-build.mjs";
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../../../src/shared/build/source-record.mjs";

const INVALID_SOURCE_ADDRESS_PATTERN = /Invalid source address/;

const BUILD_CLOUDFOREST_RECORDS_LEFT_PATTERN =
	/^build: cloudforest: \d+ records left out$/;

const SITE = "cloudforest";

const editRecord = (scratch, name, edit) =>
	editDataRecord({ scratch, product: SITE, name, edit });

const readRecord = (scratch, name) => {
	const file = join(
		scratch,
		resolveProductRecordPath(SITE, name, {
			exists: (path) => existsSync(join(scratch, path)),
		}),
	);
	return readProductRecordValue(readFileSync(file, "utf8"), file);
};

it("goes on without failed records and their dependent cards, keeping other cards of each area", (test) => {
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
	const { files, block } = buildLeftOutReceipt(scratch, SITE);
	assert.deepEqual(
		files["deck/pages.json"].map(({ id }) => id),
		[`page ${firstOfPlace}`],
	);
	const cards = files["deck/cards.json"];
	assert.equal(cards.length, 2, "only the two refused cards leave the deck");
	assert.deepEqual(
		cards.find(({ id }) => id === `card ${firstOfPlace}`).followed,
		[`page ${firstOfPlace}`],
	);
	assert.ok(
		files["deck/areas.json.cards"].some(({ followed }) =>
			followed?.includes(`card ${firstOfPlace}`),
		),
		"the area reports only its missing card reference",
	);
	assert.equal(files["deck/areas.json"], undefined);
	assert.ok(files["deck/places.json"].length >= 2);
	assert.equal(files["setup/names.json"].length, 1);
	assert.equal(
		files["about/credits.json.assets"]?.length,
		1,
		JSON.stringify(Object.keys(files)),
	);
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
	const { files, block } = buildLeftOutReceipt(scratch, SITE);
	// the affected review face is skipped with its missing card
	assert.deepEqual(
		files["config/site.mjs cardReviews.faces"].find(({ id }) => id === "long"),
		{ id: "long", followed: [`card ${reviewed}`] },
	);
	assert.ok(
		files["deck/cards.json"].some(({ id }) => id === `card ${reviewed}`),
	);
	assert.ok(
		block.some((line) =>
			line.includes("cloudforest config/site.mjs cardReviews.faces long"),
		),
	);
});

it("withholds both unlawful page sources from the built card parts and reports them", (test) => {
	const scratch = buildTestScratch("forest-source-address-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	const ids = [];
	editRecord(scratch, "deck/pages.json", (pages) => {
		for (const [index, address] of [
			[0, "https://docs.aws.amazon.com/bad path"],
			[1, "ftp://example.test/guide"],
		]) {
			const item = pages[index];
			ids.push(item.id);
			item.thread[0].pages[0] = address;
		}
		ids.push(pages.find((item) => item.id.startsWith("amazon-s3/")).id);
	});
	const { files, block } = buildLeftOutReceipt(scratch, SITE);
	for (const id of ids.slice(0, 2)) {
		assert.match(
			files["deck/pages.json"].find((row) => row.id === `page ${id}`).error,
			INVALID_SOURCE_ADDRESS_PATTERN,
		);
		assert.ok(files["deck/cards.json"].some((row) => row.id === `card ${id}`));
		assert.ok(block.some((line) => line.includes(id)));
	}
	const partFolder = join(scratch, "dist/cloudforest/parts");
	const offered = new Set();
	for (const name of readdirSync(partFolder).filter((file) =>
		file.startsWith("deck-"),
	)) {
		const source = readFileSync(join(partFolder, name), "utf8");
		runInNewContext(source, {
			window: {
				CTales: {
					parts: {
						register: (_name, cards) => {
							assert.ok(Array.isArray(cards), name);
							for (const card of cards) offered.add(card.id);
						},
					},
				},
			},
		});
	}
	for (const id of ids.slice(0, 2)) assert.equal(offered.has(id), false);
	assert.equal(offered.has(ids[2]), true);
});
