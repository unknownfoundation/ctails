// Plant web search destinations and links in the markup that the check reads.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { parse } from "../../../scripts/check/html.mjs";
import {
	findWebSearchPlacementFaults,
	findWebSearchHostFaults,
} from "../../../scripts/check/web-search-links/inspect.mjs";
import { WEB_SEARCH_URL_PREFIX } from "../../../src/shared/views/sources/web-search-config.mjs";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";
import { crossProductWord } from "../../../scripts/build/words.mjs";

const href = WEB_SEARCH_URL_PREFIX + "Question";
const link = `<a data-web-search="entry" href="${href.replace("&", "&amp;")}" target="_blank" rel="noopener noreferrer" aria-label="Search the web about a service ${crossProductWord("common.newTab")}">Search the web</a>`;
const retirementLink = link.replace(
	href.replace("&", "&amp;"),
	WEB_SEARCH_URL_PREFIX.replace("&", "&amp;"),
);
const sunset = (html) =>
	`<div class="row"><div class="card"><ul class="source-links">${html}</ul></div></div>`;
const findings = (site, html, enabled = true) =>
	findWebSearchPlacementFaults({
		site,
		tree: parse(html),
		enabled,
		search: WEB_SEARCH_URL_PREFIX,
	});

describe("built Search the web links", () => {
	after(removeTrees);

	const balloon = "src/cloudballoon";
	const balloonPart = "dist/cloudballoon/later/question.js";
	const rightAnswer = link.replace(
		'data-web-search="entry"',
		'data-web-search="answer"',
	);
	const wrongAnswer = link.replace(
		'data-web-search="entry"',
		'data-web-search="answer"',
	);
	const sources = (body) => `<div class="choice-sources">${body}</div>`;
	const verdict = (body, state = "is-right") =>
		`<article class="question has-verdict ${state}">${body}</article>`;
	const preAnswer = "Search the web appears before an answer";

	for (const [claim, markup, fault] of [
		["accepts a right verdict link", verdict(sources(rightAnswer)), null],
		[
			"accepts a wrong verdict link",
			verdict(sources(wrongAnswer), "is-wrong"),
			null,
		],
		[
			"refuses a link before the verdict",
			`<article class="question">${sources(rightAnswer)}</article>`,
			preAnswer,
		],
		[
			"refuses a link inside a template under verdict sources",
			verdict(sources(`<template>${rightAnswer}</template>`)),
			preAnswer,
		],
		[
			"refuses a verdict link outside its sources",
			verdict(rightAnswer),
			preAnswer,
		],
		[
			"refuses a retirement mark in verdict sources",
			verdict(sources(link)),
			"Search the web must mark an answer link",
		],
	]) {
		it(`N141 H-R05 Balloon ${claim} in a loader fragment`, () => {
			const result = runCheck(
				"all",
				makeTree({
					"src/shared/views/sources/web-search-config.mjs":
						"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
						JSON.stringify(WEB_SEARCH_URL_PREFIX),
					[balloon + "/pages/config.mjs"]: {
						parts: {
							out: "cloudballoon/later",
							files: [{ name: "question", source: "question.js" }],
						},
					},
					["dist/cloudballoon/index.html"]: verdict(sources(rightAnswer)),
					[balloonPart]: `window.CTales.parts.register("question", ${JSON.stringify(markup)});`,
				}),
				["--check=web-search-links", "cloudballoon"],
			);
			const count = Number(Boolean(fault));
			assert.deepEqual(
				result.lines.filter((line) =>
					line.startsWith("web-search-links: dist/"),
				),
				fault ? [`web-search-links: ${balloonPart}:1: ${fault}`] : [],
			);
			assert.equal(
				result.code,
				count,
				result.stderr || result.lines.join("\n"),
			);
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

	it("reads source beside an assembled build without counting generated search links as source", () => {
		const result = runCheck(
			"web-search-links",
			makeTree({
				"src/shared/views/sources/web-search-config.mjs":
					"export const WEB_SEARCH_ENABLED=true; export const WEB_SEARCH_URL_PREFIX=" +
					JSON.stringify(WEB_SEARCH_URL_PREFIX),
				"src/cloudsunset/pages/config.mjs": {},
				"dist/cloudsunset/index.html": link,
				"src/cloudsunset/managers/dist/example.js": JSON.stringify(href),
			}),
			["cloudsunset"],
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

	it("A15 finds a search host outside the shared config in raw source", () => {
		const host = new URL(href).hostname;
		assert.deepEqual(
			findWebSearchHostFaults(
				[
					{
						path: "src/shared/views/sources/web-search-config.mjs",
						text: href,
					},
					{ path: "src/cloudsoup/planted.mjs", text: href },
				],
				host,
			),
			["src/cloudsoup/planted.mjs:1: search host belongs in the shared config"],
		);
	});

	it("SF.03 requires a Mark as the final child of the Soup section", () => {
		const mark = link.replace(
			'data-web-search="entry"',
			'class="web-search-mark" data-web-search="section"',
		);
		const card = (body) =>
			'<article class="soup-svc"><section class="panel" data-kind="parts">' +
			'<section class="sec"><div class="sec-head"><h3>Parts</h3></div>' +
			body +
			"</section></section></article>";
		assert.deepEqual(findings("cloudsoup", card("<p>Part</p>" + mark)), []);
		assert.deepEqual(findings("cloudsoup", card(mark + "<p>Part</p>")), [
			"1: Search the web must be last in its section",
		]);
		const chip = mark.replace("web-search-mark", "source-link");
		assert.deepEqual(findings("cloudsoup", card("<p>Part</p>" + chip)), [
			"1: Search the web must use the section Mark button",
		]);
		assert.match(
			findings(
				"cloudsoup",
				card('<div class="source-links">' + chip + "</div>"),
			).join("\n"),
			/no listed place/,
		);
		assert.match(
			findings("cloudsoup", card(mark + mark))[0],
			/needs one Search the web link/,
		);
	});

	it("holds the final link of a Sunset entry and rejects it anywhere else", () => {
		assert.deepEqual(findings("cloudsunset", sunset(`<li>${link}</li>`)), []);
		assert.match(
			findings("cloudsunset", sunset(`<li>${link}</li><li>Later</li>`))[0],
			/last/,
		);
		assert.match(
			findings("cloudsunset", `<footer>${link}</footer>`)[0],
			/listed place/,
		);
		assert.match(
			findings("cloudsunset", sunset("<li>A source</li>"))[0],
			/needs one Search the web link/,
		);
	});

	it("RR.02 SM.01 D12 the built retirement link supplies its question before activation", () => {
		assert.match(
			findings("cloudsunset", sunset(`<li>${retirementLink}</li>`))[0],
			/needs one encoded question/,
		);
		assert.deepEqual(findings("cloudsunset", sunset(`<li>${link}</li>`)), []);
	});

	it("A7 rejects the pre-answer link on each interactive product and also a hidden link when switched off", () => {
		for (const site of ["cloudballoon", "cloudforest"]) {
			assert.match(
				findings(site, `<template>${link}</template>`)[0],
				/before an answer/,
			);
			assert.deepEqual(findings(site, '<div class="source-links"></div>'), []);
		}
		assert.match(
			findings("cloudsunset", sunset(`<li hidden>${link}</li>`), false)[0],
			/switched off/,
		);
		assert.deepEqual(
			findings("cloudsunset", sunset("<li>A source</li>"), false),
			[],
		);
	});

	const forestQuestion = (body) =>
		`<div class="question-content">${body}</div>`;
	const forestVerdict = '<p class="question-verdict">Missed</p>';
	const forestWhy = `<div class="why">${wrongAnswer}</div>`;
	const forestPage = "dist/cloudforest/index.html";
	const forestPart = "dist/cloudforest/games/question.js";

	for (const [surface, path] of [
		["built page", forestPage],
		["loader fragment", forestPart],
	]) {
		for (const [state, markup, count] of [
			["accepts a live verdict", forestQuestion(forestVerdict + forestWhy), 0],
			[
				"refuses a template as the verdict",
				forestQuestion(
					'<template class="question-verdict">Missed</template>' + forestWhy,
				),
				1,
			],
			["refuses a missing verdict", forestQuestion(forestWhy), 1],
			[
				"refuses a verdict in a sibling panel",
				forestQuestion(forestVerdict) + forestQuestion(forestWhy),
				1,
			],
		]) {
			const fragment = surface === "loader fragment";
			it(`N141 H-R01 Forest ${state} in a ${surface}`, () => {
				const tree = makeTree({
					"src/shared/views/sources/web-search-config.mjs":
						"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
						JSON.stringify(WEB_SEARCH_URL_PREFIX),
					"src/cloudforest/pages/config.mjs": {
						parts: {
							out: "cloudforest/games",
							files: [{ name: "question", source: "question.js" }],
						},
					},
					[forestPage]: fragment ? forestQuestion("") : markup,
					[forestPart]: `window.CTales.parts.register("question", ${JSON.stringify(fragment ? markup : forestQuestion(""))});`,
				});
				const result = runCheck("all", tree, [
					"--check=web-search-links",
					"cloudforest",
				]);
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

	it("N141 H-R05 Forest refuses a retirement mark after a live verdict", () => {
		const result = runCheck(
			"web-search-links",
			makeTree({
				"src/shared/views/sources/web-search-config.mjs":
					"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
					JSON.stringify(WEB_SEARCH_URL_PREFIX),
				"src/cloudforest/pages/config.mjs": {},
				[forestPage]: forestQuestion(
					forestVerdict + `<div class="why">${link}</div>`,
				),
			}),
			["cloudforest"],
		);
		assert.equal(result.code, 1);
		assert.deepEqual(
			result.lines.filter((line) => line.startsWith("web-search-links: dist/")),
			[
				`web-search-links: ${forestPage}:1: Search the web must mark an answer link`,
			],
		);
		assert.match(
			result.last,
			/1 pages read, 0 interactive loader fragments read, 1 finding in cloudforest$/,
		);
	});

	it("N141 Forest requires a safe verdict link", () => {
		assert.deepEqual(
			findings(
				"cloudforest",
				forestQuestion(
					forestVerdict + wrongAnswer.replace(' rel="noopener noreferrer"', ""),
				),
			),
			["1: Search the web needs a named, safe new tab and no tooltip"],
		);
	});

	it("A16 runs the check red on an anchor in a footer outside the listed places", () => {
		const tree = makeTree({
			"src/shared/views/sources/web-search-config.mjs":
				"export const WEB_SEARCH_ENABLED = true; export const WEB_SEARCH_URL_PREFIX = " +
				JSON.stringify(WEB_SEARCH_URL_PREFIX),
			"dist/cloudsunset/index.html": "<footer>" + link + "</footer>",
		});
		const result = runCheck("web-search-links", tree, ["cloudsunset"]);
		assert.equal(result.code, 1, result.stderr || result.last);
		assert.match(result.last, /1 finding in cloudsunset$/);
		assert.ok(
			result.lines.some((line) =>
				/index.html:.*Search the web has no listed place here/.test(line),
			),
		);
	});

	it("rejects an unmarked search link and an unsafe marked anchor", () => {
		assert.match(
			findings(
				"cloudsunset",
				sunset(`<li>${link.replace(' data-web-search="entry"', "")}</li>`),
			)[0],
			/family search link/,
		);
		assert.match(
			findings(
				"cloudsunset",
				sunset(`<li>${link.replace(' target="_blank"', "")}</li>`),
			)[0],
			/new tab/,
		);
		assert.match(
			findings(
				"cloudsunset",
				sunset(`<li>${link.replace(" noreferrer", "")}</li>`),
			)[0],
			/new tab/,
		);
	});
});
