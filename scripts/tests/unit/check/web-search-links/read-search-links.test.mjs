import assert from "node:assert/strict";
import { it } from "node:test";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import {
	WEB_SEARCH_MAX_LENGTH,
	WEB_SEARCH_URL_PREFIX,
} from "../../../../../src/shared/sources/web-search-config.mjs";
import {
	WEB_SEARCH_CONFIG_PATH,
	WEB_SEARCH_PLACEMENT,
} from "../../../../check/web-search-links/settings.mjs";
import {
	checkWebSearchHost,
	checkWebSearchPlacement,
} from "../../../../check/web-search-links/read-search-links.mjs";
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

const LAST_PATTERN = /last/;

const LISTED_PLACE_PATTERN = /listed place/;

const NEEDS_ONE_SEARCH_THE_WEB_LINK_PATTERN = /needs one Search the web link/;

const NEEDS_ONE_ENCODED_QUESTION_PATTERN = /needs one encoded question/;

const BEFORE_AN_ANSWER_PATTERN = /before an answer/;

const SWITCHED_OFF_PATTERN = /switched off/;

const FAMILY_SEARCH_LINK_PATTERN = /family search link/;

const NEW_TAB_PATTERN = /new tab/;

const NO_LISTED_PLACE_PATTERN = /no listed place/;

const retirementLink = link.replace(
	href.replace("&", "&amp;"),
	WEB_SEARCH_URL_PREFIX.replace("&", "&amp;"),
);

const readFindings = (product, html, enabled = true) =>
	checkWebSearchPlacement(
		{
			site: product,
			tree: parseHtml(html),
			enabled,
			search: WEB_SEARCH_URL_PREFIX,
			maximumLength: WEB_SEARCH_MAX_LENGTH,
			label: SEARCH_LABEL,
			newTab: NEW_TAB_ANNOUNCEMENT,
		},
		WEB_SEARCH_PLACEMENT,
	);

it("finds a search host outside the shared config in raw source", () => {
	const host = new URL(href).hostname;

	assert.deepEqual(
		checkWebSearchHost(
			[
				{
					path: "src/shared/sources/web-search-config.mjs",
					text: href,
				},
				{ path: "src/cloudsoup/planted.mjs", text: href },
			],
			host,
			WEB_SEARCH_CONFIG_PATH,
		),
		["src/cloudsoup/planted.mjs:1: search host belongs in the shared config"],
	);
});

it("requires a Mark as the final child of the Soup section", () => {
	const mark = link.replace(
		'data-web-search="entry"',
		'class="web-search-mark" data-web-search="section"',
	);
	const buildCardMarkup = (body) =>
		'<article class="soup-service"><section class="panel" data-kind="parts">' +
		'<section class="section"><div class="section-head"><h3>Parts</h3></div>' +
		body +
		"</section></section></article>";

	assert.deepEqual(
		readFindings("cloudsoup", buildCardMarkup(`<p>Part</p>${mark}`)),
		[],
	);
	assert.deepEqual(
		readFindings("cloudsoup", buildCardMarkup(`${mark}<p>Part</p>`)),
		["1: Search the web must be last in its section"],
	);

	const chip = mark.replace("web-search-mark", "source-link");

	assert.deepEqual(
		readFindings("cloudsoup", buildCardMarkup(`<p>Part</p>${chip}`)),
		["1: Search the web must use the section Mark button"],
	);
	assert.match(
		readFindings(
			"cloudsoup",
			buildCardMarkup(`<div class="source-links">${chip}</div>`),
		).join("\n"),
		NO_LISTED_PLACE_PATTERN,
	);
	assert.match(
		readFindings("cloudsoup", buildCardMarkup(mark + mark))[0],
		NEEDS_ONE_SEARCH_THE_WEB_LINK_PATTERN,
	);
});

it("holds the final link of a Sunset entry and rejects it anywhere else", () => {
	assert.deepEqual(
		readFindings("cloudsunset", buildSunsetMarkup(`<li>${link}</li>`)),
		[],
	);
	assert.match(
		readFindings(
			"cloudsunset",
			buildSunsetMarkup(`<li>${link}</li><li>Later</li>`),
		)[0],
		LAST_PATTERN,
	);
	assert.match(
		readFindings("cloudsunset", `<footer>${link}</footer>`)[0],
		LISTED_PLACE_PATTERN,
	);
	assert.match(
		readFindings("cloudsunset", buildSunsetMarkup("<li>A source</li>"))[0],
		NEEDS_ONE_SEARCH_THE_WEB_LINK_PATTERN,
	);
});

it("the built retirement link supplies its question before activation", () => {
	assert.match(
		readFindings(
			"cloudsunset",
			buildSunsetMarkup(`<li>${retirementLink}</li>`),
		)[0],
		NEEDS_ONE_ENCODED_QUESTION_PATTERN,
	);
	assert.deepEqual(
		readFindings("cloudsunset", buildSunsetMarkup(`<li>${link}</li>`)),
		[],
	);
});

it("requires one encoded question and refuses the tooltip on an otherwise lawful link", () => {
	const original = href.replaceAll("&", "&amp;");
	for (const suffix of ["", "two words", "query&amp;extra=1"]) {
		const address = WEB_SEARCH_URL_PREFIX.replaceAll("&", "&amp;") + suffix;
		const changed = link.replace(original, address);
		assert.deepEqual(
			readFindings("cloudsunset", buildSunsetMarkup(`<li>${changed}</li>`)),
			["1: Search the web needs one encoded question"],
		);
	}
	const tooltip = link.replace("<a ", '<a title="Search" ');
	assert.deepEqual(
		readFindings("cloudsunset", buildSunsetMarkup(`<li>${tooltip}</li>`)),
		["1: Search the web needs a named, safe new tab and no tooltip"],
	);
});

it("rejects the pre-answer link on each interactive product and also a hidden link when switched off", () => {
	for (const product of ["cloudballoon", "cloudforest"]) {
		assert.match(
			readFindings(product, `<template>${link}</template>`)[0],
			BEFORE_AN_ANSWER_PATTERN,
		);
		assert.deepEqual(
			readFindings(product, '<div class="source-links"></div>'),
			[],
		);
	}
	assert.match(
		readFindings(
			"cloudsunset",
			buildSunsetMarkup(`<li hidden>${link}</li>`),
			false,
		)[0],
		SWITCHED_OFF_PATTERN,
	);
	assert.deepEqual(
		readFindings("cloudsunset", buildSunsetMarkup("<li>A source</li>"), false),
		[],
	);
});

it("Forest requires a safe verdict link", () => {
	assert.deepEqual(
		readFindings(
			"cloudforest",
			buildForestQuestion(
				forestVerdict + answerLink.replace(' rel="noopener noreferrer"', ""),
			),
		),
		["1: Search the web needs a named, safe new tab and no tooltip"],
	);
});

it("rejects an unmarked search link and an unsafe marked anchor", () => {
	assert.match(
		readFindings(
			"cloudsunset",
			buildSunsetMarkup(
				`<li>${link.replace(' data-web-search="entry"', "")}</li>`,
			),
		)[0],
		FAMILY_SEARCH_LINK_PATTERN,
	);
	assert.match(
		readFindings(
			"cloudsunset",
			buildSunsetMarkup(`<li>${link.replace(' target="_blank"', "")}</li>`),
		)[0],
		NEW_TAB_PATTERN,
	);
	assert.match(
		readFindings(
			"cloudsunset",
			buildSunsetMarkup(`<li>${link.replace(" noreferrer", "")}</li>`),
		)[0],
		NEW_TAB_PATTERN,
	);
});
