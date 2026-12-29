// The labels, phrases and catalogue of the built Balloon quiz pages.

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { BALLOON_CATALOGUE } from "../../../../scripts/shared/config/balloon-catalogue.mjs";
import { PART_DELIVERY } from "../../../../scripts/shared/config/part-delivery.mjs";
import { REPOSITORY_LAYOUT } from "../../../../scripts/shared/config/repository-layout.mjs";
import {
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../../../scripts/shared/delivery/script-addresses.mjs";
import {
	listParts,
	renderListScript,
} from "../../../../scripts/shared/delivery/write-parts.mjs";
import { checkBalloonCatalogue } from "../../../../scripts/shared/records/check-balloon-catalogue.mjs";
import { readSiteBuild } from "../../../../src/shared/build/places.mjs";
import { resolveParts } from "../../../../src/shared/build/resolve-parts.mjs";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";
import {
	app,
	build,
	built,
	openBuiltQuiz,
	plant,
	read,
	registerRenderPagesFixture,
	scratch,
	site,
} from "../../../fixtures/cloudballoon/render-pages-fixture.mjs";
import {
	lengthChoices,
	playQuiz,
} from "../../../support/cloudballoon/startup-page.mjs";

const CLASS_ACTION_BUTTON_NEXT_PATTERN =
	/class="action-button next" disabled hidden><span[^>]*>Go on<\/span>/;

const CLASS_STATIC_ANSWER_PATTERN = /<p class="static-answer"[^>]*>(.*?)<\/p>/s;

const ID_SCRIPT_WORDS_PATTERN = /id="script-words">([^<]+)</;

const ID_CATALOGUE_PATTERN = /id="catalogue">([^<]+)</;

const BUTTON_DATA_AREA_COST_PATTERN = /<button[^>]+ data-area="cost"[^>]+>/;

const ROWS_COST_PATTERN = /("rows":\[[^\]]*)[,]"cost"/;

const PUBLIC_ROWS_DIFFER_QUALIFYING_PATTERN =
	/public rows differ from qualifying areas/;

const RIGHT_CARDS_PATTERN = /0 right ~ 8 cards \/ 1/;

const BUSINESS_APPLICATIONS_MACHINE_LEARNING_PATTERN =
	/Business applications OR Machine learning &amp; Generative AI &amp; Migration &amp; Cost/;

const ANSWER_PATTERN = / = Answer/;

const BEFORE_S3_STANDARD_PATTERN = / BEFORE S3 Standard/;

const BALLOON_CLOUD_PATTERN = /Balloon ~ Cloud/;

const CLASS_FOOT_MAKER_DATA_PATTERN =
	/class="foot-maker"[^>]*>[\s\S]*?data-label="link.wordJoiner">[^<]+<\/span><svg class="foot-out"/;

registerRenderPagesFixture();

const page = join(scratch, "dist/cloudballoon");

it("supplied label forms reach static markup and script words, and missing labels keep their locale", (t) => {
	plant(t, "src/cloudballoon/config/records/catalogue.mjs", (data) => {
		data.labels.push({
			field: `cloudballoon/labels.json#labels[${data.labels.length}]`,
			key: "next-question",
			text: "Go on together",
			text_for_one: "Go on",
		});
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const html = read(join(page, "index.html"));
	const words = JSON.parse(html.match(ID_SCRIPT_WORDS_PATTERN)[1]);
	assert.deepEqual(words["question.next"], {
		one: "Go on",
		many: "Go on together",
	});
	assert.equal(words["question.toEnd"], "See where you are");
	assert.ok(!Object.hasOwn(words, "next-question"));
	assert.match(html, CLASS_ACTION_BUTTON_NEXT_PATTERN);
});

it("an unmapped label leaves only its part out of the generated quiz catalogue", (t) => {
	plant(t, "src/cloudballoon/config/records/catalogue.mjs", (data) => {
		data.labels.push({
			field: `cloudballoon/labels.json#labels[${data.labels.length}]`,
			key: "unmapped-label",
			text: "Extra",
			text_for_one: null,
		});
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const report = JSON.parse(
		read(join(scratch, "reports/build/left-out-records.json")),
	);
	assert.deepEqual(report.cloudballoon.files, {
		"catalogue.json.labels.key": [
			{ id: "unmapped-label", error: "Unmapped Balloon label unmapped-label" },
		],
	});
	const html = read(join(page, "index.html"));
	const words = JSON.parse(html.match(ID_SCRIPT_WORDS_PATTERN)[1]);
	assert.equal(words["question.next"], "Next question");
	assert.ok(!Object.hasOwn(words, "unmapped-label"));
	assert.ok(
		!html.includes('data-field="cloudballoon/labels.json#labels[0].text"'),
	);
	const catalogue = JSON.parse(html.match(ID_CATALOGUE_PATTERN)[1]);
	const ids = JSON.parse(gunzipSync(Buffer.from(catalogue.areaIds, "base64")));
	assert.ok(ids.storage.includes("amazon-s3-access-point-policy"));
});

it("the static quiz follows the translated order and punctuation of its phrases", (t) => {
	const change = (file, replacementWords) =>
		plant(t, `${app}/locales/${file}.mjs`, (data) =>
			Object.assign(data, replacementWords),
		);
	change("question", {
		counter: "{m} cards / {n}",
		progress: "{score}{mark}{counter}",
		mark: " ~ ",
	});
	change("home", {
		listNext: "{first} & {next}",
		listLast: "{next} OR {first}",
	});
	change("answer", { line: "{answers} = {label}" });
	change("pick", { withStatement: "{statement} BEFORE {choice}" });
	change("site", { masthead: "{product} ~ {cloud}" });
	const emptyAreas = new Set([
		"machine-learning",
		"generative-ai",
		"migration",
		"cost",
		"business-applications",
	]);
	plant(t, "src/cloudballoon/config/records/catalogue.mjs", (catalogue) => {
		catalogue.quizzes = catalogue.quizzes.filter(
			(row) => !emptyAreas.has(row.id),
		);
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const html = read(join(page, "index.html"));
	const visible = html.replace(/<[^>]+>/g, "");
	assert.match(visible, RIGHT_CARDS_PATTERN);
	assert.match(visible, BUSINESS_APPLICATIONS_MACHINE_LEARNING_PATTERN);
	assert.match(visible, ANSWER_PATTERN);
	assert.match(visible, BEFORE_S3_STANDARD_PATTERN);
	assert.match(visible, BALLOON_CLOUD_PATTERN);
	assert.match(html, CLASS_FOOT_MAKER_DATA_PATTERN);
	const words = JSON.parse(html.match(ID_SCRIPT_WORDS_PATTERN)[1]);
	for (const key of [
		"pick.withStatement",
		"pick.sentenceWithStatement",
		"timer.clock",
	]) {
		assert.equal(typeof words[key], "string", key);
	}
});

it("a multi-answer list follows its own format inside the translated answer line", async (t) => {
	plant(t, `${app}/locales/answer.mjs`, (words) => {
		words.list = "{next} / {first}";
		words.line = "{answers} = {label}";
	});
	const source = (path) =>
		pathToFileURL(buildSourceFileReader(scratch).locate(join(app, path))).href;
	const { reviewQuestions: QUESTIONS } = await import(
		source("build/content/read-catalogue.mjs")
	);
	const { renderReadingQuestion } = await import(
		source("build/templates/feature-markup.mjs")
	);
	const item = structuredClone(QUESTIONS[0]);
	item.choices.forEach((choice, index) => {
		choice.is_right = true;
		choice.text = `Item ${index + 1}`;
	});
	const line = renderReadingQuestion(item, 0).match(
		CLASS_STATIC_ANSWER_PATTERN,
	)[1];
	assert.ok(item.choices.length >= 2);
	assert.equal(
		line.replace(/<[^>]+>/g, ""),
		`${item.choices
			.map((choice) => choice.text)
			.reverse()
			.join(" / ")} = Answer`,
	);
});

it("the static report and the live catalogue use the length and misses of the same review fixture", (t) => {
	plant(t, `${app}/features/quiz/config/review.mjs`, (review) => {
		review.lengthCount = 5;
		review.missPositionsIndex = [0];
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const html = read(join(page, "index.html"));
	assert.equal((html.match(/class="question" id="question-/g) ?? []).length, 5);
	assert.equal((html.match(/class="is-missed"/g) ?? []).length, 1);
	const catalogue = JSON.parse(html.match(ID_CATALOGUE_PATTERN)[1]);
	assert.equal(catalogue.review.length, 5);
	assert.deepEqual(catalogue.review.misses, [0]);
});

for (const fixtureCount of [1, 5, 19, 20, 21, 60]) {
	it(`offers a pool of ${fixtureCount} in its own row and in All areas`, async (t) => {
		plant(t, "data/cloudballoon/areas/cost.json", (area) => {
			const example = area.questions[0];
			area.questions = Array.from({ length: fixtureCount }, (_, index) => ({
				...example,
				id: `fixture-${index}`,
			}));
		});
		const run = build();
		assert.equal(run.status, 0, run.stderr);
		const html = read(join(page, "index.html"));
		const catalogue = JSON.parse(html.match(ID_CATALOGUE_PATTERN)[1]);
		const areas = JSON.parse(
			gunzipSync(Buffer.from(catalogue.areaIds, "base64")),
		);
		assert.deepEqual(
			areas.cost,
			Array.from({ length: fixtureCount }, (_, index) => `fixture-${index}`),
		);
		assert.match(html, BUTTON_DATA_AREA_COST_PATTERN);
		assert.ok(catalogue.rows.includes("cost"));
		assert.ok(catalogue.rows.includes("all"));
		const manifest = readSiteBuild(
			site,
			scratch,
			REPOSITORY_LAYOUT.distributionFolder,
		);
		const parts = listParts({
			delivery: PART_DELIVERY,
			budgets: { default: 512000, sites: {} },
			parts: resolveParts(
				scratch,
				manifest.parts,
				REPOSITORY_LAYOUT.distributionFolder,
			),
			read: (path) =>
				read(
					findScriptAddress(
						buildSourceFileReader(scratch).resolvePhysicalFile(path),
					),
				),
		});
		assert.deepEqual(parts.problems, []);
		const scratchBuilt = (name) => {
			if (readLogicalScriptAddress(name) === "balloon.js") {
				return built(readLogicalScriptAddress(name));
			}
			if (readLogicalScriptAddress(name) === "parts/parts.js") {
				return renderListScript(parts.list);
			}
			return read(join(page, name));
		};
		const single = openBuiltQuiz(
			"?screen=setup&area=cost&quiz-length=60",
			scratchBuilt,
		);
		await single.ready;
		const eligible = [20, 40, 60].filter((length) => length <= fixtureCount);
		const expected = eligible.at(-1) ?? fixtureCount;
		if (fixtureCount < 20) {
			assert.equal(single.select("fieldset.setup-length").hidden, true);
			assert.equal(single.select(".set-pool-length"), null);
		} else {
			assert.deepEqual(
				lengthChoices(single),
				[20, 40, 60].map((length) => [
					length,
					length > fixtureCount,
					length === expected,
				]),
			);
		}
		const dealt = await playQuiz(single, expected);
		assert.equal(new Set(dealt).size, expected);
		assert.ok(dealt.every((id) => areas.cost.includes(id)));
		const mixed = openBuiltQuiz(
			"?screen=setup&area=all&quiz-length=60",
			scratchBuilt,
			4,
		);
		await mixed.ready;
		assert.ok(
			(await playQuiz(mixed, 60)).some((id) => areas.cost.includes(id)),
			`All areas dealt a question from the pool of ${fixtureCount}`,
		);
	});
}

it("the catalogue check requires an area with one question group in the ordinary quiz rows", (t) => {
	plant(t, "src/cloudballoon/config/records/catalogue.mjs", (data) => {
		const only = data.groups.find((group) => group.area === "cost");
		data.groups = data.groups.filter(
			(group) => group.area !== "cost" || group.id === only.id,
		);
	});
	plant(t, "data/cloudballoon/areas/cost.json", (area) => {
		const group = area.questions[0].group;
		area.questions = area.questions.filter(
			(question) => question.group === group,
		);
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const builtPage = join(page, "index.html");
	assert.ok(
		checkBalloonCatalogue(scratch, join(scratch, app), {
			page: builtPage,
			settings: BALLOON_CATALOGUE,
		}).questions > 0,
	);
	const html = read(builtPage);
	const missing = html.replace(ROWS_COST_PATTERN, "$1");
	assert.notEqual(missing, html);
	writeFileSync(builtPage, missing);
	assert.throws(
		() =>
			checkBalloonCatalogue(scratch, join(scratch, app), {
				page: builtPage,
				settings: BALLOON_CATALOGUE,
			}),
		new RegExp(PUBLIC_ROWS_DIFFER_QUALIFYING_PATTERN),
	);
});
