import assert from "node:assert/strict";
import { it } from "node:test";
import { inspectBareNumbers } from "../../../../shared/testing/fixtures/number-check-values.mjs";
import { renderSourceRecord } from "../../../../../src/shared/build/source-record.mjs";

const stylesheet = "src/cloudforest/features/table/table.css";

const sharedRegistry = "src/shared/tokens/conditions.tokens.mjs";

const siteRegistry = "src/cloudforest/config/conditions.mjs";

const palette = "src/cloudforest/styles/palette.tokens.mjs";

const condition = (name, value) => ({ name, $value: value });

const tokens = (...values) => ({
	items: [{ selector: ":root", tokens: values }],
});

const conditions = (records) =>
	`// Named viewport conditions.\n${renderSourceRecord(records)}`;

const scan = (css, files = {}, site = "cloudforest") =>
	inspectBareNumbers(
		{
			[stylesheet]: css,
			[sharedRegistry]: tokens(
				condition("--condition-hover", "(hover: hover)"),
			),
			...files,
		},
		{ args: [site] },
	);

it("rejects a raw media predicate that has an equal name", () => {
	const plant = scan("/* conditions */\n@media (hover:\n hover) {}");
	assert.equal(plant.code, 1);
	assert.deepEqual(plant.lines.slice(0, -1), [
		`bare-numbers: ${stylesheet}:2: use --condition-hover for that media condition`,
	]);
});

it("accepts a named media condition and ignores quoted or commented raw text", () => {
	const twin = scan(
		[
			"/* @media (hover: hover) {} */",
			'a::before { content: "@media (hover: hover) {}" }',
			"@media (--condition-hover) {}",
		].join("\n"),
	);
	assert.equal(twin.code, 0, twin.lines.join("\n"));
});

it("rejects a named predicate written raw as one part of a media query", () => {
	const plant = scan("@media screen and (hover: hover) {}");
	assert.equal(plant.code, 1);
	assert.deepEqual(plant.lines.slice(0, -1), [
		`bare-numbers: ${stylesheet}:1: use --condition-hover for that media condition`,
	]);
	assert.equal(scan("@media screen and (--condition-hover) {}").code, 0);
});

it("rejects a screen predicate declared in an unrelated token file", () => {
	const plant = scan("@media (--condition-shallow) {}", {
		[palette]: tokens(condition("--condition-shallow", "(max-height: 30rem)")),
	});
	assert.equal(plant.code, 1);
	assert.deepEqual(plant.lines.slice(0, -1), [
		`bare-numbers: ${palette}: declare --condition-shallow in ${siteRegistry}`,
	]);
});

it("rejects an extra family screen condition outside the family registry", () => {
	const palettePath = "src/shared/tokens/palette.tokens.mjs";
	const plant = scan("", {
		[palettePath]: tokens(
			condition("--condition-shallow", "(max-height: 30rem)"),
		),
	});
	assert.equal(plant.code, 1);
	assert.deepEqual(plant.lines.slice(0, -1), [
		`bare-numbers: ${palettePath}: declare --condition-shallow in ${sharedRegistry}`,
	]);
});

it("rejects a second declaration of a family screen predicate", () => {
	const plant = scan("@media (--condition-hover) {}", {
		[siteRegistry]: conditions([
			{
				name: "condition-hover",
				predicate: "(hover: hover)",
				description: "Wide controls.",
			},
		]),
	});
	assert.equal(plant.code, 1);
	assert.deepEqual(plant.lines.slice(0, -1), [
		`bare-numbers: ${siteRegistry}: --condition-hover repeats a screen condition in ${sharedRegistry}`,
	]);
});

it("accepts a site screen predicate and a named threshold beside its container", () => {
	const twin = scan(
		"@media (--condition-shallow) {} @container hand (--condition-hand-compact) {}",
		{
			[siteRegistry]: conditions([
				{
					name: "condition-shallow",
					predicate: "(max-height: 30rem)",
					description: "Reduce space around the table.",
				},
			]),
			"src/cloudforest/features/table/table.tokens.mjs": tokens(
				condition("--condition-hand-compact", "(max-width: 20rem)"),
			),
		},
	);
	assert.equal(twin.code, 0, twin.lines.join("\n"));
});

it("rejects a raw predicate and duplicate condition in Soup", () => {
	const soupStylesheet = "src/cloudsoup/styles/panel.css";
	const soupRegistry = "src/cloudsoup/config/conditions.mjs";
	const plant = scan(
		"",
		{
			[soupRegistry]: conditions([
				{
					name: "condition-hover-copy",
					predicate: "(hover: hover)",
					description: "Shows an outline on hover.",
				},
			]),
			[soupStylesheet]: "@media (hover: hover) {}",
		},
		"cloudsoup",
	);
	assert.equal(plant.code, 1);
	assert.deepEqual(plant.lines.slice(0, -1), [
		`bare-numbers: ${soupRegistry}: --condition-hover-copy repeats a screen condition in ${sharedRegistry}`,
		`bare-numbers: ${soupStylesheet}:1: use --condition-hover for that media condition`,
	]);
});
