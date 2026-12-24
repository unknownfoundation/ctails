// A record that fails its schema, and every record that refers to one left out, is left out: the build goes on, names what it left out, and the page offers none of it.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
import { PART_DELIVERY } from "../../../scripts/shared/config/part-delivery.mjs";
import { readPart } from "../../../scripts/shared/delivery/write-parts.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import {
	answerHistoryOf as buildAnswerHistory,
	storeOf,
} from "../../fixtures/cloudballoon/quiz-fixtures.mjs";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";
import {
	buildLeftOutReceipt,
	editDataRecord,
} from "../../support/shared/build-left-out-receipt.mjs";
import { copyIsolatedSiteInputs } from "../../support/shared/isolated-site-build.mjs";

const INVALID_SOURCE_ADDRESS_PATTERN = /Invalid source address/;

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
	const { files, block } = buildLeftOutReceipt(scratch, SITE);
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

it("withholds both unlawful question sources and offers their lawful neighbour", (test) => {
	const scratch = buildTestScratch("balloon-source-address-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	const ids = [];
	editRecord(scratch, "areas/cost.json", (area) => {
		for (const [index, address] of [
			[0, "https://docs.aws.amazon.com/bad path"],
			[1, "ftp://example.test/guide"],
		]) {
			const item = area.questions[index];
			ids.push(item.id);
			item.thread[0].pages[0] = address;
		}
		ids.push(area.questions[2].id);
	});
	const { files, block } = buildLeftOutReceipt(scratch, SITE);
	const offered = new Set(
		readOfferedQuestionIds(
			readFileSync(join(scratch, "dist/cloudballoon/index.html"), "utf8"),
		),
	);
	for (const id of ids.slice(0, 2)) {
		const record = files["areas/cost.json.questions"].find(
			(row) => row.id === id,
		);
		assert.match(record.error, INVALID_SOURCE_ADDRESS_PATTERN);
		assert.ok(block.some((line) => line.includes(id)));
		assert.equal(offered.has(id), false);
	}
	assert.equal(offered.has(ids[2]), true);
});

it("keeps questions and fixed source labels for a card whose name is empty", (test) => {
	const scratch = buildTestScratch("balloon-empty-card-name-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	editRecord(scratch, "cards/services.json", (services) => {
		services.find(({ key }) => key === "storage/amazon-s3").name = "";
	});
	const { files } = buildLeftOutReceipt(scratch, SITE);
	assert.deepEqual(files, {
		"cards/services.json.name": [
			{ id: "storage/amazon-s3", error: "Empty source link name" },
		],
	});
	const page = readFileSync(
		join(scratch, "dist/cloudballoon/index.html"),
		"utf8",
	);
	assert.ok(
		readOfferedQuestionIds(page).includes("amazon-s3-access-point-policy"),
	);
	const doc = builtDocument(page);
	const link = doc.querySelector(
		'a.source-link[href="../cloudsoup/storage/amazon-s3/index.html"]',
	);
	assert.equal(link.textContent, "Cloud Soup");
	assert.equal(link.getAttribute("aria-label"), "Cloud Soup (opens a new tab)");
	assert.equal(link.getAttribute("data-field-aria"), null);
	assert.ok(
		doc.querySelector(
			'a.source-link[href="https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html"]',
		),
	);
});

for (const [description, change, error] of [
	[
		"a blank ask",
		(question) => {
			question.ask = "";
		},
		"ask: empty question text",
	],
	[
		"a blank choice",
		(question) => {
			question.choices[0].text = "";
		},
		"choices[0].text: empty choice text",
	],
	[
		"a null choice",
		(question) => {
			question.choices[0].text = null;
		},
		"choices[0].text: empty choice text",
	],
]) {
	it(`leaves an unanswerable question with ${description} out of the quiz and retains the other saved answer`, (test) => {
		const scratch = buildTestScratch("balloon-unanswerable-");
		test.after(() => rmSync(scratch, { recursive: true, force: true }));
		copyIsolatedSiteInputs(scratch, SITE);
		const removed = "amazon-s3-access-point-policy";
		const twin = "amazon-s3-automatic-storage-tier";
		editRecord(scratch, "areas/storage.json", (area) => {
			change(area.questions.find(({ id }) => id === removed));
		});
		const { files } = buildLeftOutReceipt(scratch, SITE);
		assert.deepEqual(files, {
			"areas/storage.json.questions": [{ id: removed, error }],
		});
		const page = readFileSync(
			join(scratch, "dist/cloudballoon/index.html"),
			"utf8",
		);
		const { areaIds } = JSON.parse(INLINE_CATALOGUE.exec(page)[1]);
		const areas = JSON.parse(gunzipSync(Buffer.from(areaIds, "base64")));
		assert.ok(!areas.storage.includes(removed));
		assert.ok(areas.storage.includes(twin));
		const surviving = [];
		for (const root of [ROOT, scratch]) {
			const folder = join(root, "dist/cloudballoon/parts");
			const names = readdirSync(folder).filter((name) =>
				name.startsWith("storage."),
			);
			assert.equal(names.length, 1);
			const { content, problem } = readPart(
				{ name: "storage", text: readFileSync(join(folder, names[0]), "utf8") },
				PART_DELIVERY,
			);
			assert.equal(problem, undefined);
			const part = JSON.parse(gunzipSync(Buffer.from(content, "base64")));
			const question = part.questions.find(({ id }) => id === twin);
			assert.ok(question);
			surviving.push(JSON.stringify(question));
			if (root === scratch)
				assert.ok(!part.questions.some(({ id }) => id === removed));
		}
		assert.equal(surviving[0], surviving[1]);
		const key = "cloudballoon.answered.storage";
		const store = storeOf({
			[key]: JSON.stringify({
				v: 2,
				fingerprint: "before",
				ids: [removed, twin],
			}),
		});
		const history = buildAnswerHistory({ areas, fingerprint: "after", store });
		assert.deepEqual(history.readAnsweredIds("storage"), [twin]);
		assert.deepEqual(JSON.parse(store.getItem(key)), {
			v: 2,
			fingerprint: "after",
			ids: [twin],
		});
	});
}
