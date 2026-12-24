// Use equal question totals to isolate ordered identity when checking a built catalogue.
import { renderSourceRecord } from "../../../../../src/shared/build/source-record.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { BALLOON_CATALOGUE } from "../../../../shared/config/balloon-catalogue.mjs";
import { checkBalloonCatalogue } from "../../../../shared/records/check-balloon-catalogue.mjs";
import { buildRecordSourceValues } from "../../../../shared/testing/fixtures/record-source-values.mjs";
import {
	INERT_INLINE_NOTE,
	listScriptAttributes,
} from "../../../../shared/testing/fixtures/inline-script-values.mjs";
import {
	balloon,
	buildSiteFixture,
	renderInlineCatalogue,
} from "../../build/site/fixtures/assembly-values.mjs";

const STORAGE_QUESTION_COUNT_DIFFERS_PATTERN =
	/storage: question count differs/;

const PUBLIC_ROWS_DIFFER_FROM_QUALIFYING_AREAS_PATTERN =
	/public rows differ from qualifying areas/;

const INLINE_CATALOGUE_STORAGE_QUESTION_PATTERN =
	/inline catalogue: storage: question/;

const CATALOGUE_STORAGE_PATTERN = /catalogue.*storage/;

const INLINE_CATALOGUE_PATTERN = /inline catalogue/;

const THE_INLINE_CATALOGUE_NAMES_NO_AREA_PATTERN =
	/the inline catalogue names no area/;

const MISSING_INLINE_CATALOGUE_PATTERN =
	/dist\/cloudballoon\/index\.html: inline catalogue: ENOENT/;

const INLINE_CATALOGUE_THE_NAMES_NO_QUESTION_PATTERN =
	/inline catalogue: the inline catalogue names no question/;

const QUESTION_COUNT_DIFFERS_PATTERN = /question count differs/;

const QUESTION_ORDER_MISMATCH_PATTERN =
	/storage: question 1 is "second", expected "first"/;

const INLINE_CATALOGUE_THE_NAMES_NO_AREA_PATTERN =
	/inline catalogue: the inline catalogue names no area/;

const checkCatalogue = (files) => {
	const { context, sources } = buildRecordSourceValues(files);
	const { root } = context;
	return checkBalloonCatalogue(root, join(root, BALLOON_SOURCE_FOLDER), {
		page: join(root, PAGE),
		settings: BALLOON_CATALOGUE,
		readPage: sources.readFile,
		readSources: () => sources,
	});
};

const BALLOON_SOURCE_FOLDER = "src/cloudballoon";

const PAGE = "dist/cloudballoon/index.html";

const buildCatalogueTree = (
	ids,
	{
		empty = false,
		page: includePage = true,
		questions = [{ id: "first" }, { id: "second" }],
	} = {},
) => {
	const areas = empty ? [] : ["storage"];
	const encoded = gzipSync(
		JSON.stringify(empty ? {} : { storage: ids }),
	).toString("base64");
	const files = {
		"src/cloudballoon/config/records/catalogue.mjs": {
			areas,
			quizzes: areas.map((id) => ({ id })),
			smallestOfferedQuiz: 2,
		},
		"data/cloudballoon/areas/storage.json": { questions },
		[`${BALLOON_SOURCE_FOLDER}/features/quiz/adapters/catalogue-reader.mjs`]:
			"export {};",
	};

	if (includePage)
		files[PAGE] =
			'<script id="catalogue">' +
			JSON.stringify({ areaIds: encoded, rows: ids.length >= 2 ? areas : [] }) +
			"</script>";

	return files;
};

describe("the built Balloon catalogue", () => {
	const check = (ids, options) =>
		checkCatalogue(buildCatalogueTree(ids, options));

	it("accepts question IDs in source order from a source or fallback catalogue", () => {
		assert.deepEqual(check(["first", "second"]), { areas: 1, questions: 2 });
		const {
			"src/cloudballoon/config/records/catalogue.mjs": catalogue,
			...legacy
		} = buildCatalogueTree(["first", "second"]);
		legacy["data/cloudballoon/catalogue.json"] = catalogue;
		assert.deepEqual(checkCatalogue(legacy), { areas: 1, questions: 2 });
	});

	it("expects the questions the build holds: one it left out is not in the page", () => {
		const tree = buildCatalogueTree(["first"]);
		assert.throws(() => checkCatalogue(tree), QUESTION_COUNT_DIFFERS_PATTERN);
		const { context, sources } = buildRecordSourceValues(tree);
		const { root } = context;
		const readReport = () => ({
			cloudballoon: {
				files: { "areas/storage.json.questions": [{ id: "second" }] },
			},
		});
		assert.deepEqual(
			checkBalloonCatalogue(root, join(root, BALLOON_SOURCE_FOLDER), {
				page: join(root, PAGE),
				settings: BALLOON_CATALOGUE,
				readPage: sources.readFile,
				readSources: () => sources,
				readReport,
			}),
			{ areas: 1, questions: 1 },
		);
	});

	for (const [claim, ids, options, diagnostic] of [
		[
			"compares ordered question IDs even when counts match",
			["second", "first"],
			{},
			new RegExp(QUESTION_ORDER_MISMATCH_PATTERN),
		],
		[
			"refuses an empty catalogue",
			[],
			{ empty: true },
			new RegExp(INLINE_CATALOGUE_THE_NAMES_NO_AREA_PATTERN),
		],
		[
			"refuses a catalogue with no questions",
			[],
			{ questions: [] },
			new RegExp(INLINE_CATALOGUE_THE_NAMES_NO_QUESTION_PATTERN),
		],
		[
			"names a missing built page",
			["first", "second"],
			{ page: false },
			new RegExp(MISSING_INLINE_CATALOGUE_PATTERN),
		],
	]) {
		it(claim, () => {
			assert.throws(() => check(ids, options), diagnostic);
		});
	}
});

const verifyCatalogue = (note, attributes) => {
	const areaIds = gzipSync(JSON.stringify({ storage: ["one"] })).toString(
		"base64",
	);
	const files = {
		[PAGE]:
			note +
			'<script id="catalogue"' +
			attributes +
			">" +
			JSON.stringify({ areaIds, rows: [] }) +
			"</script>",
		"src/cloudballoon/config/records/catalogue.mjs": {
			areas: ["storage"],
			quizzes: [],
		},
		"data/cloudballoon/areas/storage.json": {
			questions: [{ id: "one", choices: [{ is_right: true }] }],
		},
	};

	assert.deepEqual(checkCatalogue(files), { areas: 1, questions: 1 });
};

it("catalogue JSON retains its observation beside inert prose", () => {
	verifyCatalogue("", "");
	for (const { attributes } of listScriptAttributes())
		verifyCatalogue(INERT_INLINE_NOTE, attributes);
});

it("includes two-answer questions when deciding which areas and combined quiz to offer", () => {
	const question = (id, right = 1) => ({
		id,
		choices: Array.from({ length: right }, () => ({ is_right: true })),
	});
	const areas = {
		storage: ["one", "pair", "two"],
		compute: ["three", "four"],
		network: ["five"],
	};
	const run = (included, rows) =>
		checkCatalogue({
			[PAGE]: renderInlineCatalogue(included, rows),
			"src/cloudballoon/config/records/catalogue.mjs": {
				areas: ["storage", "compute", "network"],
				quizzes: ["all", "storage", "compute", "network"].map((id) => ({ id })),
				smallestOfferedQuiz: 2,
			},
			"data/cloudballoon/areas/storage.json": {
				questions: [question("one"), question("pair", 2), question("two")],
			},
			"data/cloudballoon/areas/compute.json": {
				questions: [question("three"), question("four")],
			},
			"data/cloudballoon/areas/network.json": { questions: [question("five")] },
		});
	const offered = ["all", "storage", "compute"];
	assert.deepEqual(run(areas, offered), { areas: 3, questions: 6 });
	assert.throws(
		() => run({ ...areas, storage: ["one", "two"] }, offered),
		STORAGE_QUESTION_COUNT_DIFFERS_PATTERN,
	);
	for (const rows of [
		["storage", "compute"],
		[...offered, "network"],
	])
		assert.throws(
			() => run(areas, rows),
			PUBLIC_ROWS_DIFFER_FROM_QUALIFYING_AREAS_PATTERN,
		);
});

for (const ids of [
	["one", "wrong"],
	["two", "one"],
]) {
	it(`refuses altered inline membership (${ids.join(", ")}) before replacing the publication`, () => {
		const { root, out, build, readBalloonCounts, readFileSync, writeFileSync } =
			buildSiteFixture();
		assert.deepEqual(readBalloonCounts(), { areas: 1, questions: 2 });
		build();
		const publication = join(out, "cloudballoon/index.html");
		const previous = readFileSync(publication, "utf8");

		writeFileSync(
			join(root, balloon, "index.html"),
			renderInlineCatalogue({ storage: ids }),
		);
		assert.throws(readBalloonCounts, INLINE_CATALOGUE_STORAGE_QUESTION_PATTERN);
		assert.throws(() => build(), CATALOGUE_STORAGE_PATTERN);
		assert.equal(readFileSync(publication, "utf8"), previous);
	});
}

it("refuses an inline base64 catalogue the browser cannot decode", () => {
	const { root, build, readBalloonCounts, writeFileSync } = buildSiteFixture();
	const html = renderInlineCatalogue({ storage: ["one", "two"] }).replace(
		'"areaIds":"',
		'"areaIds":"!',
	);

	writeFileSync(join(root, balloon, "index.html"), html);
	assert.throws(readBalloonCounts, INLINE_CATALOGUE_PATTERN);
	assert.throws(() => build(), INLINE_CATALOGUE_PATTERN);
});

it("refuses an empty catalogue at assembly by name", () => {
	const { root, out, build, writeFileSync, existsSync } = buildSiteFixture();
	writeFileSync(
		join(root, "src/cloudballoon/config/records/catalogue.mjs"),
		renderSourceRecord({ areas: [], quizzes: [] }),
	);
	writeFileSync(
		join(root, balloon, "index.html"),
		renderInlineCatalogue({}, []),
	);

	assert.throws(() => build(), THE_INLINE_CATALOGUE_NAMES_NO_AREA_PATTERN);
	assert.equal(existsSync(out), false);
});
