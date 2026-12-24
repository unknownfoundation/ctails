import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	readRobotsAgents,
	renderPageWithRobotsMetadata,
} from "../../../../src/shared/build/robots.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import { listElements } from "../../../support/shared/read-family-markup.mjs";

it("the common page writer refuses crawler metadata authored by a page", () => {
	const html =
		'<html><head>\n<meta charset="utf-8">\n<meta name="robots" content="noindex"></head><body></body></html>';

	assert.throws(
		() => renderPageWithRobotsMetadata(html, ["FirstBot"]),
		/already present outside the family template/,
	);
});

it("writes the default restriction and the named crawler exceptions into a plain page head", () => {
	const html =
		'<head>\n<meta charset="utf-8">\n<meta name="description" content="A reference">\n</head>';
	const result = renderPageWithRobotsMetadata(html, ["FirstBot", "SecondBot"]);

	assert.deepEqual(
		listElements(result, "meta").map(({ attributes }) => [
			attributes.name,
			attributes.content,
		]),
		[
			[undefined, undefined],
			["robots", "noindex, nofollow, noarchive, nosnippet"],
			["FirstBot", "index, follow"],
			["SecondBot", "index, follow"],
			["description", "A reference"],
		],
	);
	assert.throws(
		() => renderPageWithRobotsMetadata("<head></head>", []),
		/needs a page head with its character encoding/,
	);
});

it("refuses a named crawler or crawler directives even when the other field appears innocuous", () => {
	for (const content of [
		'<meta name="firstBot" content="some words">',
		'<meta name="UnknownBot" content="nofollow, noarchive">',
	]) {
		const html = '<head>\n<meta charset="utf-8">\n' + content + "</head>";
		assert.throws(
			() => renderPageWithRobotsMetadata(html, ["FirstBot"]),
			/already present outside the family template/,
		);
	}
});

it("keeps the registered crawler spellings and refuses malformed, duplicate or reserved names", (test) => {
	const root = buildTestScratch("crawler-");
	test.after(() => rmSync(root, { force: true, recursive: true }));
	mkdirSync(join(root, "src"));
	writeFileSync(
		join(root, "src/sites.mjs"),
		'export const SOURCE_FOLDER = "src", FAMILY_FOLDER = "src/shared"; export const FAMILY_ENTRIES = { robots: "agents.json" }, SITES = {};',
	);
	const agentsFile = join(root, "agents.json");
	writeFileSync(agentsFile, '{"allowed":["FirstBot","Second-Bot"]}');
	assert.deepEqual(readRobotsAgents(root), ["FirstBot", "Second-Bot"]);

	for (const allowed of [null, [4], ["not a crawler"], ["<>"]]) {
		writeFileSync(agentsFile, JSON.stringify({ allowed }));
		assert.throws(
			() => readRobotsAgents(root),
			/needs a list of crawler names/,
		);
	}
	for (const allowed of [["FirstBot", "firstBot"], ["robots"]]) {
		writeFileSync(agentsFile, JSON.stringify({ allowed }));
		assert.throws(
			() => readRobotsAgents(root),
			/needs distinct crawler names other than robots/,
		);
	}
});
