import assert from "node:assert/strict";
import { it } from "node:test";
import { SOURCE_JSON_READERS } from "../../../../check/source-json/settings.mjs";
import { checkSourceJson } from "../../../../check/source-json/source-json.mjs";

const check = (paths, selectedProducts = []) =>
	checkSourceJson(paths, {
		sourceFolder: "src",
		selectedProducts,
		readerExceptions: SOURCE_JSON_READERS,
	});

it("holds authored JSON in source while leaving data and test fixtures available", () => {
	const data = ["data/site/record.json", "tests/unit/site/fixture.json"];
	const path = "src/site/settings.json";
	assert.deepEqual(check([...data, path]), {
		findings: [`${path}: project-owned JSON belongs in an .mjs module`],
		sourceFiles: 1,
	});
	assert.deepEqual(check([...data, "src/site/settings.mjs"]), {
		findings: [],
		sourceFiles: 1,
	});
});

it("accepts listed source JSON readers and reports unlisted JSON", () => {
	const readerFiles = Object.keys(SOURCE_JSON_READERS);
	const unlistedPath = "src/cloudforest/locales/unlisted.json";
	const red = check([...readerFiles, unlistedPath], ["cloudforest"]);
	assert.deepEqual(red, {
		findings: [`${unlistedPath}: project-owned JSON belongs in an .mjs module`],
		sourceFiles: readerFiles.length + 1,
	});
	assert.deepEqual(check(readerFiles, ["cloudforest"]), {
		findings: [],
		sourceFiles: readerFiles.length,
	});
});

it("reports stale exceptions only for the selected owner and recognizes upper-case JSON", () => {
	assert.deepEqual(
		checkSourceJson(["src/first/locales/menu.JSON"], {
			sourceFolder: "src",
			selectedProducts: ["first"],
			readerExceptions: {
				"src/first/pages.json": "first reader",
				"src/second/pages.json": "second reader",
			},
		}),
		{
			findings: [
				"src/first/locales/menu.JSON: project-owned JSON belongs in an .mjs module",
				"src/first/pages.json: JSON exception for first reader has no file in source",
			],
			sourceFiles: 1,
		},
	);
});
