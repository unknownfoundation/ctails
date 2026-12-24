import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isTokenFile,
	listFileEntries,
} from "../../../../shared/repository/source-entries.mjs";

it("lists file entries through directories and recognizes the configured token suffix", () => {
	const folder = { name: "styles", isDirectory: () => true };
	const page = { name: "page.mjs", isDirectory: () => false };
	const token = { name: "page.tokens.json", isDirectory: () => false };
	const entries = new Map([
		["/source", [folder, page]],
		["/source/styles", [token]],
	]);
	const listed = [...listFileEntries("/source", (path) => entries.get(path))];

	assert.deepEqual(
		listed.map(({ path }) => path),
		["/source/styles/page.tokens.json", "/source/page.mjs"],
	);
	assert.deepEqual(
		listed
			.filter(({ path }) => isTokenFile(path, [".tokens.json"]))
			.map(({ entry }) => entry),
		[token],
	);
});
