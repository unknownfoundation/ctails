import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { it } from "node:test";
import {
	checkFiguresInWords,
	listPageLabels,
	checkShownWords,
} from "../../../../src/shared/build/page-checks.mjs";

it("reports page warnings in reading order within each check and preserves valid target and label controls", () => {
	const html = [
		'<div id="repeat" data-label="known"></div>',
		'<p id="repeat" aria-labelledby="repeat absent" data-label-aria="other">left behind</p>',
		'<a href="#missing">Missing</a>',
		'<a href="#repeat">Present</a>',
		'<a href="#undrawn" data-not-drawn>Contents</a>',
		'<a href="https://invalid.example/">Same tab</a>',
		'<a href="https://valid.example/" target="_blank" rel="noopener noreferrer">New tab</a>',
	].join("\n");
	const warnings = [];
	const labels = listPageLabels(html, {
		name: "page",
		used: new Set(["known"]),
		leftBehind: ["left behind"],
		warn: (warning) => warnings.push(warning),
	});
	assert.deepEqual(warnings, [
		"page: duplicate id repeat",
		"page: a link to no id missing",
		"page: an aria reference to no id absent",
		"page: a data-label that names no word other",
		"page: left behind: left behind",
		'page: a link out without a new tab: <a href="https://invalid.example/">',
	]);
	assert.deepEqual([...labels], ["known", "other"]);
});

it("reports literal figures in both forms while allowing fill slots and named figures", () => {
	const warnings = [];
	assert.doesNotThrow(() =>
		checkFiguresInWords(
			[
				["name", "Amazon EC2"],
				["count", { one: "{count} item", many: "{count} items, 7 total" }],
				["plain", "Two seats, 1 round"],
			],
			["EC2"],
			(warning) => warnings.push(warning),
		),
	);
	assert.deepEqual(warnings, [
		"a figure typed into the word count: {count} items, 7 total",
		"a figure typed into the word plain: Two seats, 1 round",
	]);
});

it("reports only words absent from both rendered and alternate views", () => {
	const warnings = [];
	checkShownWords(
		[
			["used", "Yes"],
			["alternate", "For later"],
			["stray", "Never shown"],
		],
		new Set(["used"]),
		{ warn: (warning) => warnings.push(warning), apart: ["alternate"] },
	);
	assert.deepEqual(warnings, ["a word never shown stray"]);
});

it("allows a bare fragment and requires both protections on an outward link", () => {
	const warnings = [];
	const address = `https://example.invalid/${"a".repeat(90)}`;
	const missingTarget = `<a href="${address}" rel="noopener">`;
	const missingRel = '<a href="https://example.invalid/" target="_blank">';
	const missingNoreferrer =
		'<a href="https://example.invalid/" target="_blank" rel="noopener">';
	listPageLabels(
		`<a href="#">Start</a>${missingTarget}Long</a>${missingRel}Other</a>${missingNoreferrer}Another</a>`,
		{
			used: new Set(),
			warn: (warning) => warnings.push(warning),
		},
	);
	assert.deepEqual(warnings, [
		`a link out without a new tab: ${missingTarget.slice(0, 80)}`,
		`a link out without a new tab: ${missingRel}`,
		`a link out without a new tab: ${missingNoreferrer}`,
	]);
});

it("exempts a missing target when the undrawn marker precedes or follows the link", () => {
	const problems = [];
	const html =
		'<a data-not-drawn href="#first">First</a><a href="#second" class="row" data-not-drawn>Second</a>' +
		'<a data-not-drawn-extra href="#third">Third</a><a href="#fourth">Fourth</a>';

	listPageLabels(html, {
		used: new Set(),
		warn: (problem) => {
			return problems.push(problem);
		},
	});
	assert.deepEqual(problems, [
		"a link to no id third",
		"a link to no id fourth",
	]);
});

it("compares decoded links and IDs, still warning for missing targets", () => {
	const problems = [];
	const html =
		'<a href="#a&amp;b">Link</a><div id="a&amp;b">Target</div>' +
		'<a href="#c&amp;d">Missing</a><div aria-labelledby="a&amp;b"></div>';

	listPageLabels(html, {
		used: new Set(),
		warn: (problem) => {
			return problems.push(problem);
		},
	});
	assert.deepEqual(problems, ["a link to no id c&d"]);
});

it("accepts each product’s configured name and slots, and refuses a similar word at build time", () => {
	for (const product of [
		"cloudballoon",
		"cloudforest",
		"cloudsoup",
		"cloudsunset",
	]) {
		const settings = new URL(
			`../../../../src/${product}/config/site.mjs`,
			import.meta.url,
		);
		const { namesWithFigures } = readSourceRecord(
			readFileSync(settings, "utf8"),
		);
		const allowed = namesWithFigures[0];
		const near = `${allowed}9`;
		const findings = [];
		checkFiguresInWords(
			[
				["allowed", allowed],
				["count", "Take {n2} more"],
				["near", near],
			],
			namesWithFigures,
			(finding) => findings.push(finding),
		);
		assert.deepEqual(
			findings,
			[`a figure typed into the word near: ${near}`],
			product,
		);
	}

	const names = ["Scratch balloon 7"];
	const findings = [];
	const check = (description) =>
		checkFiguresInWords([["site.description", description]], names, (finding) =>
			findings.push(finding),
		);
	check(names[0]);
	assert.deepEqual(findings, []);
	check("Scratch balloon 8");
	assert.deepEqual(findings, [
		"a figure typed into the word site.description: Scratch balloon 8",
	]);
});
