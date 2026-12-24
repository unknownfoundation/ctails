import assert from "node:assert/strict";
import { it } from "node:test";
import { WEB_SEARCH_URL_PREFIX } from "../../../../../src/shared/sources/web-search-config.mjs";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import {
	BUILT_CHECK_CONTEXT,
	BUILT_EVIDENCE,
} from "../../../../check/built-evidence/settings.mjs";
import { WEB_SEARCH_CONFIG_PATH } from "../../../../check/web-search-links/settings.mjs";
import { runWebSearchLinks } from "../../../../check/web-search-links/web-search-links.mjs";
import { parseScript } from "../../../../shared/syntax/read-program.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { buildCheckContext } from "../../../../shared/repository/build-check-context.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../shared/testing/site-registry.mjs";
import {
	answerLink,
	buildForestQuestion,
	buildSunsetMarkup,
	forestVerdict,
	href,
	link,
	NEW_TAB_ANNOUNCEMENT,
	SEARCH_LABEL,
} from "../../../../shared/testing/fixtures/search-link-markup.mjs";

const UNREGISTERED_WEB_SEARCH_LINK_PATTERN =
	/index.html:.*Search the web has no listed place here/;

const SUNSET_SEARCH_FINDING_SUMMARY_PATTERN =
	/^web-search-links: 5 source files read, 1 pages read, 0 interactive loader fragments read, 1 finding in cloudsunset, 5 source files$/;

const TRAILING_1_FINDING_IN_CLOUDSUNSET_PATTERN = /1 finding in cloudsunset$/;

const FOREST_SEARCH_FINDING_SUMMARY_PATTERN =
	/1 pages read, 0 interactive loader fragments read, 1 finding in cloudforest$/;

const SEARCH_FINDING_SUMMARY_PATTERN =
	/1 pages read, 0 interactive loader fragments read, 1 finding/;

const SUNSET_CLEAN_SEARCH_SUMMARY_PATTERN =
	/^web-search-links: 5 source files read, 1 pages read, 0 interactive loader fragments read, 0 findings in cloudsunset, 5 source files$/;

const readConfigValues = (source) =>
	Object.fromEntries(
		parseScript(source, WEB_SEARCH_CONFIG_PATH)
			.body.flatMap(({ declaration }) => declaration?.declarations ?? [])
			.map(({ id, init }) => [id.name, init.value]),
	);

const readWordValues = (files, key, root) => {
	const [path, ...fields] = key.split(".");
	const namespace = path === "common" ? "control" : path;
	const file = files[`src/shared/locales/${namespace}.mjs`];
	if (root && file)
		return fields.reduce((value, field) => value?.[field], file);
	return key === "common.newTab" ? NEW_TAB_ANNOUNCEMENT : SEARCH_LABEL;
};

const inspectSearchLinks = async (
	fixtures,
	{ args = [], prepareParts = (settings) => settings, recordSettingsRead } = {},
) => {
	const files = Object.keys(fixtures).some((path) =>
		path.startsWith("src/shared/locales/"),
	)
		? { ...fixtures, "src/sites.mjs": "export const SITES = {};" }
		: fixtures;
	const product = args.find((word) => !word.startsWith("--"));
	const context = {
		...buildCheckValues(files, product),
		evidence: BUILT_EVIDENCE,
	};
	const readSettings = buildSettingsReader(context);
	const report = await runWebSearchLinks(context, {
		readConfig: () => readConfigValues(files[WEB_SEARCH_CONFIG_PATH]),
		readWord: (key, root) => readWordValues(files, key, root),
		readSettings: (...input) => {
			recordSettingsRead?.();
			return readSettings(...input);
		},
		resolvePartSettings: (_root, settings) => prepareParts(settings),
	});
	return { ...report, last: report.lines.at(-1), stderr: "" };
};

const inspectAggregate = async (files, options) => {
	const result = await inspectSearchLinks(files, options);
	return { ...collectSingleCheck("web-search-links", result), stderr: "" };
};

const balloon = "src/cloudballoon";

const balloonPart = "dist/cloudballoon/later/question.js";

const buildSourceMarkup = (body) => `<div class="choice-sources">${body}</div>`;

const buildVerdictMarkup = (body, state = "is-right") =>
	`<article class="question has-verdict ${state}">${body}</article>`;

const preAnswer = "Search the web appears before an answer";

for (const [claim, markup, fault] of [
	[
		"accepts a right verdict link",
		buildVerdictMarkup(buildSourceMarkup(answerLink)),
		null,
	],
	[
		"accepts a wrong verdict link",
		buildVerdictMarkup(buildSourceMarkup(answerLink), "is-wrong"),
		null,
	],
	[
		"refuses a link before the verdict",
		`<article class="question">${buildSourceMarkup(answerLink)}</article>`,
		preAnswer,
	],
	[
		"refuses a link inside a template under verdict sources",
		buildVerdictMarkup(buildSourceMarkup(`<template>${answerLink}</template>`)),
		preAnswer,
	],
	[
		"refuses a verdict link outside its sources",
		buildVerdictMarkup(answerLink),
		preAnswer,
	],
	[
		"refuses a retirement mark in verdict sources",
		buildVerdictMarkup(buildSourceMarkup(link)),
		"Search the web must mark an answer link",
	],
]) {
	it(`Balloon ${claim} in a loader fragment`, async () => {
		const result = await inspectAggregate(
			{
				"src/shared/sources/web-search-config.mjs":
					"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
					JSON.stringify(WEB_SEARCH_URL_PREFIX),
				[`${balloon}/build/config.mjs`]: {
					parts: {
						out: "cloudballoon/later",
						files: [{ name: "question", source: "question.js" }],
						areaRecords: {
							file: "cloudballoon/catalogue.json",
							list: "quizzes",
						},
					},
				},
				"src/cloudballoon/config/records/catalogue.mjs": { quizzes: [] },
				"dist/cloudballoon/index.html": buildVerdictMarkup(
					buildSourceMarkup(answerLink),
				),
				[balloonPart]: `window.CTales.parts.register("question", ${JSON.stringify(markup)});`,
			},
			{ args: ["--check=web-search-links", "cloudballoon"] },
		);
		const count = Number(Boolean(fault));

		assert.deepEqual(
			result.lines.filter((line) => line.startsWith("web-search-links: dist/")),
			fault ? [`web-search-links: ${balloonPart}:1: ${fault}`] : [],
		);
		assert.equal(result.code, count, result.lines.join("\n"));
		assert.ok(
			result.lines.some((line) =>
				line.endsWith(
					`1 pages read, 1 interactive loader fragments read, ${fault ? "1 finding" : "0 findings"} in cloudballoon`,
				),
			),
		);
		assert.equal(result.last, `all: 1 checks run, ${count} failed`);
	});
}

it("reads source beside an assembled build without counting generated search links as source", async () => {
	const result = await inspectSearchLinks(
		{
			"src/shared/sources/web-search-config.mjs":
				"export const WEB_SEARCH_ENABLED=true; export const WEB_SEARCH_URL_PREFIX=" +
				JSON.stringify(WEB_SEARCH_URL_PREFIX),
			"src/cloudsunset/build/config.mjs": {},
			"dist/cloudsunset/index.html": link,
			"src/cloudsunset/managers/dist/example.js": JSON.stringify(href),
		},
		{ args: ["cloudsunset"] },
	);

	assert.deepEqual(
		result.lines.filter((line) =>
			line.includes("belongs in the shared config"),
		),
		[
			"web-search-links: src/cloudsunset/managers/dist/example.js:1: search host belongs in the shared config",
		],
	);
});

const forestWhy = `<div class="why">${answerLink}</div>`;

const forestPage = "dist/cloudforest/index.html";

const forestPart = "dist/cloudforest/games/question.js";

for (const [surface, path] of [
	["built page", forestPage],
	["loader fragment", forestPart],
]) {
	for (const [state, markup, count] of [
		[
			"accepts a live verdict",
			buildForestQuestion(forestVerdict + forestWhy),
			0,
		],
		[
			"refuses a template as the verdict",
			buildForestQuestion(
				`<template class="question-verdict">Missed</template>${forestWhy}`,
			),
			1,
		],
		["refuses a missing verdict", buildForestQuestion(forestWhy), 1],
		[
			"refuses a verdict in a sibling panel",
			buildForestQuestion(forestVerdict) + buildForestQuestion(forestWhy),
			1,
		],
	]) {
		const isFragment = surface === "loader fragment";
		it(`Forest ${state} in a ${surface}`, async () => {
			const tree = {
				"src/shared/sources/web-search-config.mjs":
					"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
					JSON.stringify(WEB_SEARCH_URL_PREFIX),
				"src/cloudforest/build/config.mjs": {
					parts: {
						out: "cloudforest/games",
						files: [{ name: "question", source: "question.js" }],
						areaRecords: {
							file: "cloudforest/deck/areas.json",
							populated: "cards",
						},
					},
				},
				"src/cloudforest/config/records/deck/areas.mjs": [],
				[forestPage]: isFragment ? buildForestQuestion("") : markup,
				[forestPart]: `window.CTales.parts.register("question", ${JSON.stringify(isFragment ? markup : buildForestQuestion(""))});`,
			};
			const result = await inspectAggregate(tree, {
				args: ["--check=web-search-links", "cloudforest"],
			});

			assert.deepEqual(
				result.lines.filter((line) =>
					line.startsWith("web-search-links: dist/"),
				),
				Array.from(
					{ length: count },
					() =>
						`web-search-links: ${path}:1: Search the web appears before an answer`,
				),
			);
			assert.equal(result.code, count, result.lines.join("\n"));
			assert.ok(
				result.lines.some((line) =>
					line.endsWith(
						`1 pages read, 1 interactive loader fragments read, ${count ? "1 finding" : "0 findings"} in cloudforest`,
					),
				),
			);
			assert.equal(result.last, `all: 1 checks run, ${count} failed`);
		});
	}
}

it("Forest refuses a retirement mark after a live verdict", async () => {
	const result = await inspectSearchLinks(
		{
			"src/shared/sources/web-search-config.mjs":
				"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
				JSON.stringify(WEB_SEARCH_URL_PREFIX),
			"src/cloudforest/build/config.mjs": {},
			[forestPage]: buildForestQuestion(
				`${forestVerdict}<div class="why">${link}</div>`,
			),
		},
		{ args: ["cloudforest"] },
	);

	assert.equal(result.code, 1);
	assert.deepEqual(
		result.lines.filter((line) => line.startsWith("web-search-links: dist/")),
		[
			`web-search-links: ${forestPage}:1: Search the web must mark an answer link`,
		],
	);
	assert.match(result.last, FOREST_SEARCH_FINDING_SUMMARY_PATTERN);
});

it("judges an interactive fragment using the settings it already read", async () => {
	const root = {
		"src/cloudforest/build/config.mjs": {
			parts: {
				out: "cloudforest/games",
				areaRecords: { file: "cloudforest/areas.json" },
			},
		},
		[WEB_SEARCH_CONFIG_PATH]:
			"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
			JSON.stringify(WEB_SEARCH_URL_PREFIX),
		"data/cloudforest/areas.json": [{ id: "question" }],
		"dist/cloudforest/index.html": "<html><body></body></html>",
	};
	let reads = 0;
	const result = await inspectSearchLinks(root, {
		prepareParts: (settings) => ({
			...settings,
			files: [{ name: "question" }],
		}),
		recordSettingsRead: () => {
			reads++;
		},
	});
	assert.equal(reads, 1);

	assert.equal(result.stderr, "");
	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.ok(
		result.lines.includes(
			"web-search-links: NOREAD dist/cloudforest/games/question.js: missing built registration",
		),
	);
	assert.match(result.last, SEARCH_FINDING_SUMMARY_PATTERN);
});

it("reads the search address cap and both interface words from the selected root", async (t) => {
	t.after(stopFixtureTrees);
	const label = "Find on the web";
	const newTab = "(opens another tab)";
	const address = WEB_SEARCH_URL_PREFIX + "question".repeat(10);
	const buildSearchLink = async (
		maximumLength,
		{ visible = label, announcement = newTab, words = { label, newTab } } = {},
	) => {
		const root = buildCheckFixtureTree({
			"src/cloudsunset/build/config.mjs": {},
			"src/shared/sources/web-search-config.mjs":
				"export const WEB_SEARCH_ENABLED = true;\n" +
				"export const WEB_SEARCH_URL_PREFIX = " +
				JSON.stringify(WEB_SEARCH_URL_PREFIX) +
				";\n" +
				"export const WEB_SEARCH_MAX_LENGTH = " +
				maximumLength +
				";\n",
			"src/shared/locales/search.mjs": { webSearch: { label: words.label } },
			"src/shared/locales/control.mjs": { newTab: words.newTab },
			"dist/cloudsunset/index.html": buildSunsetMarkup(
				`<li><a href="${address}" data-web-search="entry" rel="noopener noreferrer" target="_blank" aria-label="${words.label} ${announcement}">${visible}</a></li>`,
			),
		});
		writeFixtureSiteRegistry(root);
		const context = buildCheckContext(
			[`--root=${root}`, "cloudsunset"],
			BUILT_CHECK_CONTEXT,
		);
		const report = await runWebSearchLinks(context);
		return { ...report, last: report.lines.at(-1) };
	};
	const control = await buildSearchLink(address.length + 1);

	assert.equal(control.code, 0, control.lines.join("\n"));
	assert.match(control.last, SUNSET_CLEAN_SEARCH_SUMMARY_PATTERN);
	const otherWords = { label: "Look it up", newTab: "(opens a separate tab)" };
	const otherRoot = await buildSearchLink(address.length + 1, {
		visible: otherWords.label,
		announcement: otherWords.newTab,
		words: otherWords,
	});
	assert.equal(otherRoot.code, 0, otherRoot.lines.join("\n"));
	assert.match(otherRoot.last, SUNSET_CLEAN_SEARCH_SUMMARY_PATTERN);
	for (const [result, fault] of [
		[
			await buildSearchLink(address.length - 1),
			"exceeds the address length cap",
		],
		[
			await buildSearchLink(address.length + 1, { visible: "Search the web" }),
			"must be a marked family search link",
		],
		[
			await buildSearchLink(address.length + 1, {
				announcement: "(opens a new tab)",
			}),
			"needs a named, safe new tab",
		],
	]) {
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.equal(result.lines.filter((line) => line.includes(fault)).length, 1);
		assert.match(result.last, SUNSET_SEARCH_FINDING_SUMMARY_PATTERN);
	}
});

it("runs the check red on an anchor in a footer outside the listed places", async () => {
	const tree = {
		"src/shared/sources/web-search-config.mjs":
			"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
			JSON.stringify(WEB_SEARCH_URL_PREFIX),
		"dist/cloudsunset/index.html": `<footer>${link}</footer>`,
	};
	const result = await inspectSearchLinks(tree, {
		args: ["cloudsunset"],
	});

	assert.equal(result.code, 1, result.last);
	assert.match(result.last, TRAILING_1_FINDING_IN_CLOUDSUNSET_PATTERN);
	assert.ok(
		result.lines.some((line) =>
			UNREGISTERED_WEB_SEARCH_LINK_PATTERN.test(line),
		),
	);
});
