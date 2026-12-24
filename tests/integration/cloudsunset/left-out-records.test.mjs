// A record that fails its schema, and every record that refers to one left out, is left out: the build goes on, names what it left out, and the page shows none of it.
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";
import {
	buildLeftOutReceipt,
	editDataRecord,
} from "../../support/shared/build-left-out-receipt.mjs";
import { copyIsolatedSiteInputs } from "../../support/shared/isolated-site-build.mjs";

const KIND_PATTERN = /kind/;

const BUILD_CLOUDSUNSET_RECORDS_LEFT_PATTERN =
	/^build: cloudsunset: \d+ records left out$/;

const SITE = "cloudsunset";

for (const [role, names] of [
	[null, ["AWS page", "AWS lifecycle list"]],
	["documentation", ["AWS page", "AWS lifecycle list"]],
	["lifecycle-list", ["AWS lifecycle list", "AWS lifecycle list"]],
]) {
	it(`builds both distinct source destinations for page role ${role}`, (test) => {
		const scratch = buildTestScratch("sunset-page-role-");
		test.after(() => rmSync(scratch, { recursive: true, force: true }));
		copyIsolatedSiteInputs(scratch, SITE);
		editRecord(scratch, "register/entries.json", (entries) => {
			entries.find(({ id }) => id === "workspaces-pool").record.page_role =
				role;
		});
		const { files } = buildLeftOutReceipt(scratch, SITE);
		assert.deepEqual(files, {});
		const doc = builtDocument(
			readFileSync(join(scratch, "dist/cloudsunset/index.html"), "utf8"),
		);
		const card = doc.getElementById("workspaces-pool-card");
		assert.ok(card);
		assert.deepEqual(
			card
				.querySelectorAll(".source-link:not([data-web-search])")
				.map((link) => [link.textContent.trim(), link.getAttribute("href")]),
			[
				[
					"Cloud Soup",
					"../cloudsoup/business-applications/amazon-workspaces/index.html",
				],
				[
					names[0],
					"https://docs.aws.amazon.com/workspaces/latest/adminguide/wsp-pools-end-of-support.html",
				],
				[
					names[1],
					"https://docs.aws.amazon.com/general/latest/gr/sunset_services.html",
				],
			],
		);
	});
}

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
	const { files, block } = buildLeftOutReceipt(scratch, SITE);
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

it("left-out report names records with a space or a non-web source address and keeps lawful neighbours", (test) => {
	const scratch = buildTestScratch("sunset-source-address-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	const ids = [];
	editRecord(scratch, "register/entries.json", (entries) => {
		for (const [index, address] of [
			[0, "https://docs.aws.amazon.com/bad path"],
			[1, "ftp://example.test/guide"],
		]) {
			ids.push(entries[index].id);
			entries[index].record.page = address;
		}
		ids.push(entries[2].id);
	});
	const { files, block } = buildLeftOutReceipt(scratch, SITE);
	assert.deepEqual(
		files["register/entries.json"]
			.map((row) => row.id)
			.sort((first, second) => first.localeCompare(second)),
		ids.slice(0, 2).sort((first, second) => first.localeCompare(second)),
	);
	assert.ok(
		block.some((line) => line.includes("reports/build/left-out-records.json")),
	);
	const html = readFileSync(
		join(scratch, "dist/cloudsunset/index.html"),
		"utf8",
	);
	assert.ok(html.includes(`id="${ids[2]}-card"`));
	for (const id of ids.slice(0, 2))
		assert.ok(!html.includes(`id="${id}-card"`), id);
});

it("the built record without an optional guide remains with its other evidence, while a supplied guide appears", (test) => {
	const scratch = buildTestScratch("sunset-optional-guide-");
	test.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, SITE);
	const ids = [];
	const guide = "https://docs.aws.amazon.com/example/migration.html";
	editRecord(scratch, "register/entries.json", (entries) => {
		entries[0].record.guide = null;
		entries[1].record.guide = guide;
		ids.push(entries[0].id, entries[1].id);
	});
	const { files } = buildLeftOutReceipt(scratch, SITE);
	assert.deepEqual(files, {});
	const doc = builtDocument(
		readFileSync(join(scratch, "dist/cloudsunset/index.html"), "utf8"),
	);
	const absent = doc.getElementById(`${ids[0]}-card`);
	const present = doc.getElementById(`${ids[1]}-card`);
	assert.ok(absent.querySelector(".source-link"));
	assert.equal(
		absent.querySelector('[data-label="source.migrationGuide"]'),
		null,
	);
	const link = present
		.querySelector('[data-label="source.migrationGuide"]')
		.closest("a");
	assert.equal(link.getAttribute("href"), guide);
	assert.equal(link.textContent.trim(), "Migration guide");
});

for (const [file, field, id, summary, reportFile, expected] of [
	[
		"register/entries.json",
		"name",
		"workspaces-pool",
		"Non-persistent WorkSpaces desktops handed out from a shared pool",
		"register/entries.json.record.name",
		[
			[
				"Cloud Soup",
				"../cloudsoup/business-applications/amazon-workspaces/index.html",
				"Cloud Soup (opens a new tab)",
				null,
				null,
			],
			[
				"AWS page",
				"https://docs.aws.amazon.com/workspaces/latest/adminguide/wsp-pools-end-of-support.html",
				"AWS page (opens a new tab)",
				null,
				null,
			],
			[
				"AWS lifecycle list",
				"https://docs.aws.amazon.com/general/latest/gr/sunset_services.html",
				"AWS lifecycle list (opens a new tab)",
				null,
				null,
			],
		],
	],
	[
		"register/versions.json",
		"name",
		"aws-cli-v1",
		"Version 1 of the AWS command line tool",
		"register/versions.json.record.name",
		[
			[
				"AWS announcement",
				"https://aws.amazon.com/blogs/developer/cli-v1-maintenance-mode-announcement/",
				"AWS announcement (opens a new tab)",
				null,
				"announcement",
			],
		],
	],
	[
		"register/renames.json",
		"old_name",
		"chatbot-rename",
		"Chat integration that sends AWS notifications to Slack and Microsoft Teams and runs AWS commands from chat",
		"register/renames.json.record.old_name",
		[
			[
				"AWS page",
				"https://docs.aws.amazon.com/chatbot/latest/adminguide/service-rename.html",
				"AWS page (opens a new tab)",
				null,
				null,
			],
		],
	],
]) {
	it(`keeps ${id} and its citations when an empty name prevents its web search`, (test) => {
		const scratch = buildTestScratch("sunset-empty-entry-name-");
		test.after(() => rmSync(scratch, { recursive: true, force: true }));
		copyIsolatedSiteInputs(scratch, SITE);
		editRecord(scratch, file, (entries) => {
			entries.find((entry) => entry.id === id).record[field] = "";
		});
		const { files } = buildLeftOutReceipt(scratch, SITE);
		assert.deepEqual(files, {
			[reportFile]: [
				{
					id,
					error:
						"Empty entry name; Search the web link and citation name context left out",
				},
			],
		});
		const doc = builtDocument(
			readFileSync(join(scratch, "dist/cloudsunset/index.html"), "utf8"),
		);
		const card = doc.getElementById(`${id}-card`);
		assert.ok(card);
		assert.equal(card.querySelector(".card-what").textContent, summary);
		assert.equal(card.querySelector("[data-web-search]"), null);
		assert.deepEqual(
			card
				.querySelectorAll(".source-link")
				.map((link) => [
					link.textContent.trim(),
					link.getAttribute("href"),
					link.getAttribute("aria-label"),
					link.getAttribute("data-field-aria"),
					link.getAttribute("data-stands-on"),
				]),
			expected,
		);
		assert.ok(
			doc
				.getElementById("amazon-chime-card")
				.querySelector("[data-web-search]"),
		);
	});
}

for (const fault of [
	{
		title: "a named replacement with no destination",
		file: "register/entries.json",
		id: "workspaces-pool",
		change: (record) => {
			record.replacement = null;
		},
		reportFile: "register/entries.json.record.replacement",
		error: "Missing or inconsistent replacement",
		omitted: "replacement",
	},
	{
		title: "an explicit absence that carries a destination",
		file: "register/entries.json",
		id: "workspaces-pool",
		change: (record) => {
			record.replacement_status = "none-named";
		},
		reportFile: "register/entries.json.record.replacement",
		error: "Missing or inconsistent replacement",
		omitted: "replacement",
	},
	{
		title: "a blank named replacement",
		file: "register/entries.json",
		id: "workspaces-pool",
		change: (record) => {
			record.replacement = "";
		},
		reportFile: "register/entries.json.record.replacement",
		error: "Missing or inconsistent replacement",
		omitted: "replacement",
	},
	{
		title: "a blank rename destination",
		file: "register/renames.json",
		id: "chatbot-rename",
		change: (record) => {
			record.new_name = "";
		},
		reportFile: "register/renames.json.record.new_name",
		error: "Missing or inconsistent replacement",
		omitted: "replacement",
	},
	{
		title: "a key day that differs from its named date",
		file: "register/entries.json",
		id: "workspaces-pool",
		change: (record) => {
			record.key_day = "2027-12-30";
		},
		reportFile: "register/entries.json.record.key_day",
		error: "Inconsistent key day",
		omitted: "date",
	},
	{
		title: "an end date with another kind of key day",
		file: "register/entries.json",
		id: "workspaces-pool",
		change: (record) => {
			record.key_day_kind = "closed-to-new";
			record.key_day = record.closed_to_new;
		},
		reportFile: "register/entries.json.record.key_day",
		error: "Inconsistent key day",
		omitted: "date",
	},
	{
		title: "a recorded status that differs from a held end date",
		file: "register/entries.json",
		id: "workspaces-pool",
		change: (record) => {
			record.status = "ended";
		},
		reportFile: "register/entries.json.record.status",
		error: "Recorded status ended differs from date-derived status ending",
		omitted: "status",
	},
]) {
	it(`retains a register entry and its evidence with ${fault.title}`, (test) => {
		const scratch = buildTestScratch("sunset-part-omission-");
		test.after(() => rmSync(scratch, { recursive: true, force: true }));
		copyIsolatedSiteInputs(scratch, SITE);
		editRecord(scratch, fault.file, (entries) => {
			fault.change(entries.find(({ id }) => id === fault.id).record);
		});
		const { files } = buildLeftOutReceipt(scratch, SITE);
		assert.deepEqual(files, {
			[fault.reportFile]: [{ id: fault.id, error: fault.error }],
		});
		const doc = builtDocument(
			readFileSync(join(scratch, "dist/cloudsunset/index.html"), "utf8"),
		);
		const row = doc.getElementById(fault.id);
		const card = doc.getElementById(`${fault.id}-card`);
		assert.ok(card.querySelector(".card-what").textContent);
		assert.ok(card.querySelector(".source-link"));
		if (fault.omitted === "replacement") {
			assert.equal(row.querySelector(".row-move").textContent.trim(), "");
			assert.equal(card.querySelector("[data-web-search]"), null);
		} else if (fault.omitted === "date") {
			assert.equal(row.querySelector(".row-when time"), null);
			assert.ok(card.querySelector('time[datetime="2027-12-31"]'));
			assert.equal(card.querySelector("[data-web-search]"), null);
		} else {
			assert.equal(row.getAttribute("data-end"), "2027-12-31");
			assert.equal(
				row.querySelector(".row-when time").getAttribute("datetime"),
				"2027-12-31",
			);
			assert.ok(card.querySelector("[data-web-search]"));
		}
	});
}
