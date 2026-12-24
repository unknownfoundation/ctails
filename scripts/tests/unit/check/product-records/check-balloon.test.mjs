import assert from "node:assert/strict";
import { test } from "node:test";
import {
	buildInstalledRecordValues,
	expectRecordsPass,
} from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";

const QUIZ_ARTWORK_MISMATCH_PATTERN =
	/quiz artwork must match the configured services or the question count of storage .*"storage\/amazon-efs"/;

const CHOICE_SUBJECT_OWNERSHIP_PATTERN =
	/\$\.questions\[56\]\.choices\[0\]\.subject: subject must own statement terms\/application-integration\/amqp \(expected "amqp"\)$/;

const MISSING_ANSWER_SOURCE_PATTERN =
	/\$\.questions\[0\]\.thread: must supply an AWS page for the answer$/;

const RECORD_FINDING_SUMMARY_PATTERN =
	/^product-records: .* [1-9]\d* findings?, [1-9]\d* source files$/m;

const TRAILING_ALL_1_CHECKS_RUN_FAILED_PATTERN = /all: 1 checks run, 1 failed$/;

const PRODUCT_RECORDS_SRC_CLOUDBALLOON_CONFIG_SITE_JSON_PATTERN =
	/product-records: src\/cloudballoon\/config\/site\.json:/;

const ICON_AMAZON_S3_PATTERN = /\.icon:.*amazon-s3/;

const AREA_ID_PATTERN = /area must name this indexed file/;

const AREA_NAME_PATTERN = /area name must agree with Soup/;

const MISSING_AREA_PATTERN = /missing indexed data file/;

const AREA_ORDER_PATTERN = /area order and membership must agree with Soup/;

const soup = "data/cloudsoup/";

const balloon = "data/cloudballoon/";

test("the indexed Balloon area keeps its reference identity and name", () => {
	const values = buildInstalledRecordValues();
	for (const [field, value, diagnostic] of [
		["id", "other", AREA_ID_PATTERN],
		["name", "Other area", AREA_NAME_PATTERN],
	]) {
		values.checkRecordPlant(
			`${balloon}areas/storage.json`,
			(area) => {
				area[field] = value;
			},
			{ diagnostic },
		);
	}
	values.checkRecordPlant(
		`${balloon}catalogue.json`,
		(catalogue) => {
			catalogue.areas.push("nonexistent");
		},
		{
			findingFile: `${balloon}areas/nonexistent.json`,
			diagnostic: MISSING_AREA_PATTERN,
		},
	);
	values.checkRecordPlant(
		`${balloon}catalogue.json`,
		(catalogue) => {
			catalogue.areas.reverse();
		},
		{ diagnostic: AREA_ORDER_PATTERN },
	);
});

for (const [position, label, subject, pointer] of [
	[
		1,
		"a wrong choice cannot name another service",
		"amazon-efs",
		"amazon-s3/definition-11",
	],
	[
		1,
		"a wrong choice cannot name another part of the same service",
		"amazon-s3/s3-intelligent-tiering",
		"amazon-s3/definition-11",
	],
	[
		0,
		"a right choice cannot name another part of the same service",
		"amazon-s3/s3-standard",
		"amazon-s3/definition-12",
	],
]) {
	test(String(label), () => {
		const values = buildInstalledRecordValues();

		values.checkRecordPlant(
			`${balloon}areas/storage.json`,
			(area) => {
				area.questions[1].choices[position].subject = subject;
			},
			{
				diagnostic: new RegExp(
					`\\$\\.questions\\[1\\]\\.choices\\[${position}\\]\\.subject: subject must own statement ${pointer} \\(expected`,
				),
			},
		);
	});
}

const writeTermQuestion = (area, values) => {
	const source = JSON.parse(
		values.readBytes(
			join(values.root, soup, "areas/application-integration.json"),
		),
	);
	const question = structuredClone(area.questions.at(-1));
	const checkedOn = question.thread[0].checked_on;
	const terms = ["amqp", "fifo", "stomp"].map((id) =>
		source.terms.find((term) => term.id === id),
	);
	const resolveTermAddress = (id) => `terms/application-integration/${id}`;

	Object.assign(question, {
		id: "broker-messaging-term",
		group: "terms/application-integration.json",
		field: "cloudballoon/terms/application-integration.json#questions[0]",
		family: "term",
		services: [],
		rests_on: [resolveTermAddress("amqp")],
		choices: terms.map(({ id, name, definition }, position) => ({
			id: `broker-messaging-term-${id}`,
			is_right: position === 0,
			text: name.text,
			subject: id,
			statement: { pointer: resolveTermAddress(id), text: definition.text },
			difference: null,
			facts: [],
		})),
		thread: terms.map(({ id, quotes }) => ({
			card: { area: "application-integration", term: id },
			pointer: resolveTermAddress(id),
			pages: [quotes[0].href],
			checked_on: checkedOn,
		})),
	});
	area.questions.push(question);

	return question;
};

test("a term choice may cite its own definition", () => {
	const values = buildInstalledRecordValues();

	values.checkWithEditedRecord(
		`${balloon}areas/application-integration.json`,
		(area) => writeTermQuestion(area, values),
		expectRecordsPass,
	);
});

test("a term choice cannot take the subject of another existing term", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		`${balloon}areas/application-integration.json`,
		(area) => {
			writeTermQuestion(area, values).choices[0].subject = "fifo";
		},
		{
			diagnostic: new RegExp(CHOICE_SUBJECT_OWNERSHIP_PATTERN),
		},
	);
});

test("a Balloon answer may cite another thread line when its own has no pages", () => {
	const values = buildInstalledRecordValues();

	values.checkWithEditedRecord(
		`${balloon}areas/storage.json`,
		(area) => {
			area.questions[0].thread[0].pages = [];
		},
		expectRecordsPass,
	);
});

test("a Balloon answer needs at least one page in its thread", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		`${balloon}areas/storage.json`,
		(area) => {
			for (const line of area.questions[0].thread) line.pages = [];
		},
		{
			diagnostic: new RegExp(MISSING_ANSWER_SOURCE_PATTERN),
		},
	);
});

const quizConfig = "src/cloudballoon/config/site.json";

const runWithLegacyQuizConfiguration = (values, edit, verify) => {
	const staged = values.root;
	const fixture = join(staged, quizConfig);
	const module = join(staged, "src/cloudballoon/config/site.mjs");

	values.move(module, fixture);
	try {
		values.checkWithEditedBytes(quizConfig, edit, verify);
	} finally {
		values.move(fixture, module);
	}
};

for (const [label, bytes, diagnostic] of [
	["malformed JSON", "{", /config\/site\.json: invalid JSON:/],
	[
		"missing mapping",
		"{}",
		/config\/site\.json: \$\.quizIcons: must be an object$/m,
	],
	[
		"array mapping",
		'{"quizIcons":[]}',
		/config\/site\.json: \$\.quizIcons: must be an object$/m,
	],
	[
		"non-list row",
		'{"quizIcons":{"storage":null}}',
		/config\/site\.json: \$\.quizIcons\.storage: must list service IDs$/m,
	],
	[
		"unknown row",
		'{"quizIcons":{"unknown":[]}}',
		/config\/site\.json: \$\.quizIcons\.unknown: must name an active quiz row$/m,
	],
]) {
	test(`quiz icon configuration reports ${label}`, () => {
		const values = buildInstalledRecordValues();

		runWithLegacyQuizConfiguration(
			values,
			() => bytes,
			(result) => {
				assert.equal(result.status, 1, result.stdout + result.stderr);
				assert.match(result.stdout, diagnostic);
				assert.match(result.stdout, RECORD_FINDING_SUMMARY_PATTERN);
				assert.match(
					result.stdout.trimEnd(),
					TRAILING_ALL_1_CHECKS_RUN_FAILED_PATTERN,
				);
			},
		);
	});
}

test("an empty mapping uses computed quiz artwork", () => {
	const values = buildInstalledRecordValues();

	runWithLegacyQuizConfiguration(
		values,
		() => '{"quizIcons":{}}',
		(result) => {
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(result.stdout, QUIZ_ARTWORK_MISMATCH_PATTERN);
			assert.doesNotMatch(
				result.stdout,
				PRODUCT_RECORDS_SRC_CLOUDBALLOON_CONFIG_SITE_JSON_PATTERN,
			);
		},
	);
});

test("the exported icon address does not decide the named card artwork", () => {
	const values = buildInstalledRecordValues();

	const file = `${balloon}cards/services.json`;
	const key = "storage/amazon-s3";
	const selectCard = (rows) => rows.find((row) => row.key === key);

	for (const folder of ["family", "shared"]) {
		const writeAddress = (rows) => {
			const card = selectCard(rows);

			card.iconSrc = `../${folder}/icons/aws/${card.icon}`;
		};
		values.checkWithEditedRecord(file, writeAddress, expectRecordsPass);
		values.checkRecordPlant(
			file,
			(rows) => {
				writeAddress(rows);
				selectCard(rows).icon = rows.find(
					(row) => row.key === "storage/amazon-ebs",
				).icon;
			},
			{ diagnostic: new RegExp(ICON_AMAZON_S3_PATTERN) },
		);
	}
});
