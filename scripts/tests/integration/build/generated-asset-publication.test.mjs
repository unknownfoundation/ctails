// Recorded font responses exercise actual staging and restoration after a failed publication.
import assert from "node:assert/strict";
import {
	copyFileSync,
	linkSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { after, before, it } from "node:test";
import {
	runFontPublication,
	writeFontSet,
} from "../../../build/fonts/fonts.mjs";
import { runWordmarkCommand } from "../../../build/wordmarks/wordmarks.mjs";
import { WORDMARK_SETTINGS } from "../../../build/wordmarks/read-wordmark-settings.mjs";
import { FONT_FETCH } from "../../../build/fonts/settings.mjs";
import { buildRecordedFontRequest } from "../../../shared/testing/fixtures/recorded-font-responses.mjs";
import { buildTestScratch } from "../../../shared/testing/test-scratch.mjs";

const EXACT_SVG_PATH_PATTERN = /^<svg .+<path d='[^']+'\/><\/svg>$/;

const URL_HTTPS_CASE_INSENSITIVE_PATTERN = /url\(['"]?(?:https?:|\/\/)/i;

let root;

let destination;

before(() => {
	root = buildTestScratch("asset-publication-");
	destination = join(root, FONT_FETCH.destination);
	mkdirSync(destination, { recursive: true });
	writeFileSync(join(destination, "ofl.txt"), "Font licence");
});

after(() => {
	if (root) rmSync(root, { force: true, recursive: true });
});

const listPublishedBytes = () =>
	Object.fromEntries(
		readdirSync(destination, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => {
				const path = join(entry.parentPath, entry.name);
				return [relative(destination, path), readFileSync(path)];
			}),
	);

it("failed staging or publication leaves the held fonts and stylesheet intact", async () => {
	const request = buildRecordedFontRequest();
	const complete = await runFontPublication(root, FONT_FETCH, { request });
	assert.equal(complete.code, 0, complete.line);

	const previous = listPublishedBytes();
	assert.equal(previous["ofl.txt"].toString(), "Font licence");
	for (const [diagnosis, operations] of [
		[
			"recorded face write failed",
			{
				writeFile: (path, ...args) => {
					if (basename(path) === "besley-normal-1.woff2")
						throw Error("recorded face write failed");
					return writeFileSync(path, ...args);
				},
			},
		],
		[
			"recorded publication failed",
			{
				moveFile: (from, to) => {
					if (basename(from) === "next" && basename(to) === "fonts")
						throw Error("recorded publication failed");
					return renameSync(from, to);
				},
			},
		],
	]) {
		const result = await runFontPublication(root, FONT_FETCH, {
			request,
			publish: (target, fontSet, settings) =>
				writeFontSet(target, fontSet, { ...settings, ...operations }),
		});
		assert.deepEqual(result, { code: 1, line: diagnosis });
		assert.deepEqual(listPublishedBytes(), previous);
		assert.deepEqual(readdirSync(dirname(destination)), ["fonts"]);
	}
});

const products = ["soup", "balloon", "forest", "sunset"];

const assertEmbeddedMarks = (stylesheet) => {
	const marks = [...stylesheet.matchAll(/^\.fam-(\w+) \{\n([^}]*)\}/gm)];
	assert.deepEqual(
		marks.map(([, name]) => name),
		products,
	);
	for (const [, name, rule] of marks) {
		const widths = [
			...rule.matchAll(
				/--wordmark-(?:cloud|word)-width: (\d+(?:\.\d{1,3})?);/g,
			),
		].map((match) => Number(match[1]));
		const drawings = [
			...rule.matchAll(
				/--wordmark-(?:cloud|word): url\("data:image\/svg\+xml,(.*?)"\);/g,
			),
		];
		assert.equal(widths.length, 2, name);
		assert.ok(
			widths.every((width) => width > 0),
			name,
		);
		assert.equal(drawings.length, 2, name);
		assert.notEqual(drawings[0][1], drawings[1][1], name);
		for (const [, drawing] of drawings)
			assert.match(decodeURIComponent(drawing), EXACT_SVG_PATH_PATTERN);
		assert.doesNotMatch(rule, URL_HTTPS_CASE_INSENSITIVE_PATTERN);
	}
};

const writeWordmarkFonts = (folder) => {
	for (const { file } of Object.values(WORDMARK_SETTINGS.faces)) {
		const asset = `${WORDMARK_SETTINGS.fontFolder}/${file}`;
		const target = join(folder, asset);
		mkdirSync(dirname(target), { recursive: true });
		copyFileSync(
			new URL(`../../../../src/shared/${asset}`, import.meta.url),
			target,
		);
	}
};

it("publishes four repeatable masks by replacing the stylesheet and cleaning its stage", async () => {
	const shared = join(root, "wordmark-publication");
	const target = join(shared, WORDMARK_SETTINGS.stylesheet);
	const previous = join(shared, "previous.css");
	writeWordmarkFonts(shared);
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(previous, "previous stylesheet");
	linkSync(previous, target);

	const first = await runWordmarkCommand([shared]);
	assert.equal(first.code, 0, first.problem);
	assert.deepEqual(
		first.drawings.map((line) => line.split(" ")[0]),
		products,
	);
	const stylesheet = readFileSync(target, "utf8");
	assertEmbeddedMarks(stylesheet);
	assert.equal(readFileSync(previous, "utf8"), "previous stylesheet");
	assert.deepEqual(readdirSync(dirname(target)), [basename(target)]);
	assert.deepEqual(await runWordmarkCommand([shared]), first);
	assert.equal(readFileSync(target, "utf8"), stylesheet);
});

it("reports the missing glyph in a local face before replacing its stylesheet", async () => {
	const shared = join(root, "wordmark-missing-glyph");
	const target = join(shared, WORDMARK_SETTINGS.stylesheet);
	const { faces } = WORDMARK_SETTINGS;
	const word = "\u0378";
	writeWordmarkFonts(shared);
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(target, "held stylesheet");

	const result = await runWordmarkCommand([shared], {
		settings: {
			...WORDMARK_SETTINGS,
			faces: { ...faces, soup: { ...faces.soup, word } },
		},
	});
	assert.deepEqual(result, {
		code: 1,
		problem: `Missing glyph for ${word} in ${join(shared, WORDMARK_SETTINGS.fontFolder, faces.soup.file)}`,
		drawings: [],
	});
	assert.equal(readFileSync(target, "utf8"), "held stylesheet");
	assert.deepEqual(readdirSync(dirname(target)), [basename(target)]);
});
