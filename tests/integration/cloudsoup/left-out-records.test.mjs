// A record that fails its schema, and every record that refers to one left out, is left out: the build goes on, reports what it left out in one block and one file, and no page refers to it.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";
import {
	buildLeftOutReceipt,
	editDataRecord,
} from "../../support/shared/build-left-out-receipt.mjs";
import { copyIsolatedSiteInputs } from "../../support/shared/isolated-site-build.mjs";

const INVALID_SOURCE_ADDRESS_PATTERN = /Invalid source address/;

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

test("goes on without the records that fail their schema or refer to one left out, and shows no link to them", (context) => {
	const scratch = buildTestScratch("soup-left-out-");
	context.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, "cloudsoup");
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
	const { files, block } = buildLeftOutReceipt(scratch, "cloudsoup");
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

test("withholds source records with a space or non-web scheme and keeps a lawful card", (context) => {
	const scratch = buildTestScratch("soup-source-address-");
	context.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, "cloudsoup");
	const ids = [];
	editRecord(scratch, "cards/storage.json", (cards) => {
		for (const [index, address] of [
			[0, "https://docs.aws.amazon.com/bad path"],
			[1, "ftp://example.test/guide"],
		]) {
			const card = cards[index];
			ids.push(card.id);
			card.definitions[0].quote.href = address;
		}
	});
	const { files, block } = buildLeftOutReceipt(scratch, "cloudsoup");
	for (const id of ids) {
		const record = files["cards/storage.json"].find((row) => row.id === id);
		assert.match(record.error, INVALID_SOURCE_ADDRESS_PATTERN);
		assert.ok(block.some((line) => line.includes(`cards/storage.json ${id}`)));
		assert.ok(
			!listBuiltFiles(join(scratch, "dist/cloudsoup")).some((path) =>
				path.endsWith(`/${id}/index.html`),
			),
		);
	}
	const lawful = readFileSync(
		join(
			scratch,
			"dist/cloudsoup/storage/aws-elastic-disaster-recovery/index.html",
		),
		"utf8",
	);
	assert.ok(lawful.includes('id="aws-elastic-disaster-recovery--name"'));
	assert.ok(
		!files["cards/storage.json"].some(
			({ id }) => id === "aws-elastic-disaster-recovery",
		),
	);
});

for (const fault of [
	{
		title:
			"keeps a new rule section and its evidence while leaving out its unavailable web search",
		change(card) {
			card.panels.rules.find(({ id }) => id === "how-it-works").id = "new-rule";
		},
		reportFile: "cards/storage.json.panels.rules",
		reportId: "amazon-s3/new-rule",
		error: "No Search the web rule new-rule",
		observe(doc) {
			const section = doc.getElementById("amazon-s3--new-rule");
			assert.equal(section.querySelector("h3").textContent, "How it works");
			assert.equal(
				section.querySelector(".claim").textContent,
				"Request rates are per partitioned prefix, and scaling is gradual",
			);
			assert.equal(section.querySelector("[data-web-search]"), null);
			const neighbour = doc.getElementById("amazon-s3--access");
			assert.equal(
				neighbour.querySelector("[data-web-search]").getAttribute("href"),
				[
					"https://www.",
					"google.com/search?q=Amazon%20Simple%20Storage%20Service%2C%20%22Access%22%3A%20What%20needs%20access%2C%20and%20what%20governs%20it%3F",
				].join(""),
			);
		},
	},
	{
		title:
			"keeps a card with an empty name without its heading, title name or name-dependent web searches",
		change(card) {
			card.name.text = "";
		},
		reportFile: "cards/storage.json.name",
		reportId: "amazon-s3",
		error:
			"Empty card name; heading, title name and name-dependent web searches left out",
		observe(doc, scratch) {
			const card = doc.getElementById("amazon-s3");
			assert.deepEqual(
				{
					heading: card.querySelector("h1")?.textContent ?? null,
					title: doc.querySelector("title").textContent,
				},
				{ heading: null, title: "Storage · Cloud Soup" },
			);
			assert.equal(card.getAttribute("aria-labelledby"), null);
			assert.equal(
				card.querySelector("nav.marks").getAttribute("aria-labelledby"),
				null,
			);
			assert.equal(
				doc.getElementById("amazon-s3--how-it-works").querySelector(".claim")
					.textContent,
				"Request rates are per partitioned prefix, and scaling is gradual",
			);
			assert.deepEqual(card.querySelectorAll("[data-web-search]"), []);
			assert.ok(card.querySelector(".source-list-link"));
			const neighbour = builtDocument(
				readFileSync(
					join(scratch, "dist/cloudsoup/storage/amazon-ebs/index.html"),
					"utf8",
				),
			);
			assert.ok(
				neighbour
					.getElementById("amazon-ebs--access")
					.querySelector("[data-web-search]"),
			);
		},
	},
	{
		title:
			"keeps a retirement part and its named neighbour when a source name is empty",
		change(card) {
			card.partNotes.find(({ id }) => id === "s3-object-lambda").name.text = "";
		},
		reportFile: "cards/storage.json.partNotes",
		reportId: "amazon-s3/s3-object-lambda",
		error: "Empty source link name",
		observe(doc) {
			const part = doc.getElementById("amazon-s3--closing-s3-object-lambda");
			assert.ok(part);
			const link = part.querySelector(".source-link");
			assert.equal(link.textContent, "Cloud Sunset");
			assert.equal(
				link.getAttribute("href"),
				"../../../cloudsunset/index.html#s3-object-lambda",
			);
			assert.equal(
				link.getAttribute("aria-label"),
				"Cloud Sunset (opens a new tab)",
			);
			assert.equal(link.getAttribute("data-field-aria"), null);
			const neighbour = doc.getElementById("amazon-s3--closing-s3-select");
			assert.equal(
				neighbour.querySelector(".source-link").getAttribute("href"),
				"../../../cloudsunset/index.html#s3-select",
			);
		},
	},
	{
		title:
			"keeps a retirement part and its citation when its exported status word is unknown",
		change(card) {
			card.partNotes.find(({ id }) => id === "s3-object-lambda").status.word =
				"status.futureWord";
		},
		reportFile: "cards/storage.json.partNotes.status.word",
		reportId: "amazon-s3/s3-object-lambda",
		error: "Unknown word status.futureWord",
		observe(doc) {
			const part = doc.getElementById("amazon-s3--closing-s3-object-lambda");
			assert.ok(part);
			assert.equal(
				part.querySelector(".part-name").textContent,
				"Amazon S3 Object Lambda",
			);
			assert.equal(part.querySelector(".status-mark"), null);
			assert.equal(
				part.querySelector(".source-link").getAttribute("href"),
				"../../../cloudsunset/index.html#s3-object-lambda",
			);
			const neighbour = doc.getElementById("amazon-s3--closing-s3-select");
			assert.equal(
				neighbour.querySelector(".source-link").getAttribute("href"),
				"../../../cloudsunset/index.html#s3-select",
			);
		},
	},
]) {
	test(fault.title, (context) => {
		const scratch = buildTestScratch("soup-card-part-");
		context.after(() => rmSync(scratch, { recursive: true, force: true }));
		copyIsolatedSiteInputs(scratch, "cloudsoup");
		editRecord(scratch, "cards/storage.json", (cards) => {
			fault.change(cards.find(({ id }) => id === "amazon-s3"));
		});
		const { files } = buildLeftOutReceipt(scratch, "cloudsoup");
		const doc = builtDocument(
			readFileSync(
				join(scratch, "dist/cloudsoup/storage/amazon-s3/index.html"),
				"utf8",
			),
		);
		fault.observe(doc, scratch);
		assert.deepEqual(files, {
			[fault.reportFile]: [{ id: fault.reportId, error: fault.error }],
		});
	});
}

for (const fault of [
	{
		title: "a blank section heading",
		area: "storage",
		card: "amazon-s3",
		section: "how-it-works",
		panel: "rules",
		change: (record) => {
			record.name.text = "";
		},
		reportFile: "cards/storage.json.panels.rules.name",
		reportId: "amazon-s3/how-it-works",
		error: "Empty section name",
		claim: "Request rates are per partitioned prefix, and scaling is gradual",
		omitted: "[data-web-search]",
	},
	{
		title: "an unknown section word",
		area: "storage",
		card: "amazon-s3",
		section: "how-it-works",
		panel: "rules",
		change: (record) => {
			record.name = { word: "panel.unknownName" };
		},
		reportFile: "cards/storage.json.panels.rules.name.word",
		reportId: "amazon-s3/how-it-works",
		error: "Unknown word panel.unknownName",
		claim: "Request rates are per partitioned prefix, and scaling is gradual",
		omitted: "[data-web-search]",
	},
	{
		title: "an unknown statement word",
		area: "storage",
		card: "amazon-s3",
		section: "how-it-works",
		panel: "rules",
		change: (record) => {
			record.lines[0].label = { word: "panel.unknownLabel" };
		},
		reportFile: "cards/storage.json.panels.rules.lines.label.word",
		reportId: "amazon-s3/how-it-works/constraint-1",
		error: "Unknown word panel.unknownLabel",
		claim: "Request rates are per partitioned prefix, and scaling is gradual",
		omitted: '[data-label="panel.unknownLabel"]',
	},
	{
		title: "an unknown section form",
		area: "storage",
		card: "amazon-s3",
		section: "how-it-works",
		panel: "rules",
		change: (record) => {
			record.form = "future-form";
		},
		reportFile: "cards/storage.json.panels.rules.form",
		reportId: "amazon-s3/how-it-works",
		error: "Unknown section form future-form",
		claim: null,
		omitted: null,
	},
	{
		title: "a missing component target",
		area: "networking",
		card: "amazon-vpc",
		section: "connectivity-types",
		panel: "parts",
		change: (record) => {
			record.component = "amazon-vpc/missing-component";
		},
		reportFile: "cards/networking.json.panels.parts.component",
		reportId: "amazon-vpc/connectivity-types",
		error: "Unknown component amazon-vpc/missing-component",
		claim:
			"Reaches other VPCs and on-premises networks; an internet gateway drops traffic routed there",
		omitted: ".component-link",
	},
	{
		title: "a missing default type",
		area: "management",
		card: "aws-systems-manager",
		section: "parameter-tiers",
		panel: "parts",
		change: (record) => {
			record.defaultType = "aws-systems-manager/missing-type";
		},
		reportFile: "cards/management.json.panels.parts.defaultType",
		reportId: "aws-systems-manager/parameter-tiers",
		error: "Unknown default type aws-systems-manager/missing-type",
		claim: "Advanced parameters incur charges",
		omitted: ".default",
	},
]) {
	test(`retains buildable card content with ${fault.title}`, (context) => {
		const scratch = buildTestScratch("soup-part-omission-");
		context.after(() => rmSync(scratch, { recursive: true, force: true }));
		copyIsolatedSiteInputs(scratch, "cloudsoup");
		editRecord(scratch, `cards/${fault.area}.json`, (cards) => {
			const card = cards.find(({ id }) => id === fault.card);
			fault.change(
				card.panels[fault.panel].find(({ id }) => id === fault.section),
			);
		});
		const { files } = buildLeftOutReceipt(scratch, "cloudsoup");
		assert.deepEqual(files, {
			[fault.reportFile]: [
				{
					id: fault.reportId,
					error: fault.error,
				},
			],
		});
		const doc = builtDocument(
			readFileSync(
				join(scratch, `dist/cloudsoup/${fault.area}/${fault.card}/index.html`),
				"utf8",
			),
		);
		const card = doc.getElementById(fault.card);
		assert.ok(card.querySelector(".definition"));
		assert.ok(card.querySelector(".source-list-link"));
		const section = doc.getElementById(`${fault.card}--${fault.section}`);
		if (fault.claim === null) {
			assert.equal(section, null);
		} else {
			assert.ok(
				section
					.querySelectorAll(".claim")
					.some((claim) => claim.textContent === fault.claim),
			);
			assert.equal(section.querySelector(fault.omitted), null);
		}
	});
}

test("keeps a group comparison without its blank heading search", (context) => {
	const scratch = buildTestScratch("soup-empty-group-name-");
	context.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, "cloudsoup");
	editRecord(scratch, "areas/networking.json", (area) => {
		area.groups.find(({ id }) => id === "network-connectivity").name.text = "";
	});
	const { files } = buildLeftOutReceipt(scratch, "cloudsoup");
	assert.deepEqual(files, {
		"areas/networking.json.groups.name": [
			{ id: "network-connectivity", error: "Empty group comparison name" },
		],
	});
	const doc = builtDocument(
		readFileSync(
			join(scratch, "dist/cloudsoup/networking/aws-cloud-wan/index.html"),
			"utf8",
		),
	);
	const section = doc.getElementById(
		"aws-cloud-wan--network-connectivity-comparison",
	);
	assert.ok(section.querySelector("table"));
	assert.equal(section.querySelectorAll("tbody tr").length, 6);
	assert.equal(section.querySelector("[data-web-search]"), null);
});
