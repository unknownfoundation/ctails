// A record that fails its schema, and every record that refers to one left out, is left out: the build goes on, reports what it left out in one block and one file, and no page refers to it.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import {
	buildIsolatedSoup,
	copyIsolatedSoupInputs,
} from "../../support/cloudsoup/isolated-build.mjs";
import {
	editDataRecord,
	readLeftOutBlock,
	readLeftOutFiles,
} from "../../support/shared/read-left-out-block.mjs";

const CARDS_PATTERN = /^cards\//;
const BUILD_CLOUDSOUP_RECORDS_LEFT_PATTERN =
	/^build: cloudsoup: \d+ records left out$/;
const CHECKED_ON_PATTERN = /checkedOn/;
const PAGE_COUNT_PATTERN = /pageCount/;

const editRecord = (scratch, name, edit) =>
	editDataRecord({ scratch, product: "cloudsoup", name, edit });
const listBuiltFiles = (folder) =>
	readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath ?? entry.path, entry.name));

it("goes on without the records that fail their schema or refer to one left out, and shows no link to them", (test) => {
	const scratch = buildTestScratch("soup-left-out-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSoupInputs(scratch);
	// a required field is missing
	editRecord(scratch, "cards/storage.json", (cards) => {
		Reflect.deleteProperty(
			cards.find(({ id }) => id === "amazon-efs"),
			"checkedOn",
		);
	});
	// a field has the wrong type
	editRecord(scratch, "cards/cost.json", (cards) => {
		cards.find(({ id }) => id === "savings-plans").pageCount.count = "many";
	});
	// a card names a group its area lacks
	editRecord(scratch, "cards/migration.json", (cards) => {
		cards.find(({ id }) => id === "aws-datasync").group = "no-such-group";
	});
	// a bundled credit is broken: it is left out and the build goes on
	editRecord(scratch, "index.json", (index) => {
		Reflect.deleteProperty(index.assets[0], "licence");
	});
	const run = buildIsolatedSoup(scratch);
	const files = readLeftOutFiles(scratch, "cloudsoup");
	const entry = (file, id) => files[file].find((left) => left.id === id);
	assert.match(
		entry("cards/storage.json", "amazon-efs").error,
		CHECKED_ON_PATTERN,
	);
	assert.match(
		entry("cards/cost.json", "savings-plans").error,
		PAGE_COUNT_PATTERN,
	);
	assert.deepEqual(entry("cards/migration.json", "aws-datasync").followed, [
		"migration/no-such-group",
	]);
	assert.equal(files["index.json.assets"].length, 1);
	// a card whose line points to a card in another file is left out with it
	const followers = Object.entries(files)
		.filter(([file]) => CARDS_PATTERN.test(file))
		.flatMap(([, left]) => left)
		.filter(({ followed }) => followed?.length);
	assert.ok(
		followers.some(({ id }) => id !== "aws-datasync"),
		"a card of another file that refers to a card left out is left out",
	);
	const block = readLeftOutBlock(run.stdout);
	assert.equal(
		block.filter((line) => BUILD_CLOUDSOUP_RECORDS_LEFT_PATTERN.test(line))
			.length,
		1,
	);
	assert.ok(
		block.some((line) =>
			line.includes("cloudsoup cards/storage.json amazon-efs"),
		),
	);
	assert.equal(
		block.at(-1),
		"build: report reports/build/left-out-records.json",
	);
	const leftOutCards = new Set(
		Object.entries(files)
			.filter(([file]) => CARDS_PATTERN.test(file))
			.flatMap(([, left]) => left.map(({ id }) => id)),
	);
	assert.ok(leftOutCards.has("amazon-efs"));
	const built = listBuiltFiles(join(scratch, "dist/cloudsoup"));
	for (const file of built) {
		const text = readFileSync(file, "utf8");
		for (const id of leftOutCards)
			assert.equal(
				text.includes(`/${id}/index.html`),
				false,
				`${file} refers to ${id}`,
			);
	}
	assert.ok(
		built.some((file) => file.endsWith("storage/index.html")),
		"the area page of a left-out card is still built",
	);
});
