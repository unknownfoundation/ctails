import assert from "node:assert/strict";
import { it } from "node:test";
import { checkFileLength } from "../../../../check/file-length/file-length.mjs";
import { MAXIMUM_FILE_LINES } from "../../../../check/file-length/settings.mjs";

it("reports source and test text past their line budget", () => {
	const lawful = "line\n".repeat(MAXIMUM_FILE_LINES);

	for (const path of ["src/site/long.html", "tests/unit/site/long.txt"]) {
		const count = MAXIMUM_FILE_LINES + 1;
		const over = checkFileLength(
			[{ path, bytes: Buffer.from(lawful + "one more\n") }],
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
