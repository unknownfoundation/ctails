import assert from "node:assert/strict";
import { it } from "node:test";
import { checkFileLength } from "../../../../check/file-length/file-length.mjs";
import { MAXIMUM_FILE_LINES } from "../../../../check/file-length/settings.mjs";

it("reports source and test text past their line budget", () => {
	const lawful = "line\n".repeat(MAXIMUM_FILE_LINES);

	for (const path of [
		"src/site/long.html",
		"tests/unit/site/long.txt",
		"tests/fixtures/shared/card.schema.json",
		"tests/fixtures/shared/authored.mjs",
	]) {
		const count = MAXIMUM_FILE_LINES + 1;
		const over = checkFileLength(
			[{ path, bytes: Buffer.from(`${lawful}one more\n`) }],
			MAXIMUM_FILE_LINES,
		);
		assert.deepEqual(over, {
			textFiles: 1,
			observations: [
				{
					path,
					subject: `${count} lines`,
					message: `${path}:${count}: ${count} lines; keep each file at or below ${MAXIMUM_FILE_LINES}`,
				},
			],
		});
		assert.deepEqual(
			checkFileLength(
				[{ path, bytes: Buffer.from(lawful) }],
				MAXIMUM_FILE_LINES,
			),
			{
				textFiles: 1,
				observations: [],
			},
		);
	}
});

it("counts the text file without counting a binary resource", () => {
	assert.deepEqual(
		checkFileLength(
			[
				{ path: "src/example/face.woff2", bytes: Buffer.from([255]) },
				{ path: "src/example/notes.txt", bytes: Buffer.from("Two\rLines") },
			],
			2,
		),
		{ textFiles: 1, observations: [] },
	);
});

const listed = "tests/browser/site/support/serialized.mjs";

const unlisted = "tests/browser/site/support/another.mjs";

const allowed = {
	[listed]: {
		lines: MAXIMUM_FILE_LINES + 1,
		reason: "one function sent whole into the page, cannot import",
	},
};

const withinLimit = Buffer.from("line\n".repeat(MAXIMUM_FILE_LINES));

const overLimit = Buffer.from(`line\n${withinLimit}`);

it("counts executable files but does not count a converted record's entries as code", () => {
	const record = Buffer.from(
		`export default [\n${"null,\n".repeat(MAXIMUM_FILE_LINES)}];\n`,
	);
	const code = Buffer.from(
		`export const count = 1;\n${"// line\n".repeat(MAXIMUM_FILE_LINES)}`,
	);
	const files = [
		{ path: "src/cloudforest/config/records/deck/cards.mjs", bytes: record },
		{ path: "src/shared/config/records/cards.mjs", bytes: record },
		{ path: "src/cloudforest/config/records/action.mjs", bytes: code },
		{ path: "src/cloudforest/config/action.mjs", bytes: code },
		{ path: "src/cloudforest/features/action.mjs", bytes: code },
	];
	const result = checkFileLength(files, MAXIMUM_FILE_LINES);
	assert.equal(result.textFiles, 4);
	assert.deepEqual(
		result.observations.map(({ path }) => path),
		files.slice(1).map(({ path }) => path),
	);
});

it("admits only the named overlong file, with the same length unlisted refused", () => {
	const count = MAXIMUM_FILE_LINES + 1;
	assert.deepEqual(
		checkFileLength(
			[
				{ path: listed, bytes: overLimit },
				{ path: unlisted, bytes: overLimit },
			],
			MAXIMUM_FILE_LINES,
			allowed,
		),
		{
			textFiles: 2,
			observations: [
				{
					path: unlisted,
					subject: `${count} lines`,
					message: `${unlisted}:${count}: ${count} lines; keep each file at or below ${MAXIMUM_FILE_LINES}`,
				},
			],
		},
	);
});

const stale = {
	path: listed,
	subject: "stale exception",
	message: `${listed}: file-length exception is stale; remove it unless the file exceeds ${MAXIMUM_FILE_LINES} lines`,
};

it("reports a listed exception whose file is missing", () => {
	assert.deepEqual(
		checkFileLength(
			[{ path: unlisted, bytes: withinLimit }],
			MAXIMUM_FILE_LINES,
			allowed,
		),
		{ textFiles: 1, observations: [stale] },
	);
});

it("reports a listed exception whose file is no longer over the limit or is binary", () => {
	assert.deepEqual(
		checkFileLength(
			[{ path: listed, bytes: withinLimit }],
			MAXIMUM_FILE_LINES,
			allowed,
		),
		{ textFiles: 1, observations: [stale] },
	);
	assert.deepEqual(
		checkFileLength(
			[{ path: listed, bytes: Buffer.from([255]) }],
			MAXIMUM_FILE_LINES,
			allowed,
		),
		{ textFiles: 0, observations: [stale] },
	);
});

it("refuses growth of an overlong listed file", () => {
	const grown = Buffer.concat([overLimit, Buffer.from("line\n")]);
	const result = checkFileLength(
		[{ path: listed, bytes: grown }],
		MAXIMUM_FILE_LINES,
		allowed,
	);
	assert.deepEqual(
		result.observations.map(({ path }) => path),
		[listed],
	);
});
