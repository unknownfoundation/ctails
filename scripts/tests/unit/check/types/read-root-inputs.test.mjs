import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readRecord,
	readRootRecord,
	resolveRelativePath,
} from "../../../../check/types/read-root-inputs.mjs";

const CANNOT_READ_JSON_AT_RECORDS_SETTINGS_SYNTAX_ERROR_PATTERN =
	/Cannot read JSON at \/records\/settings\.json: SyntaxError/;

const EXPECTED_AN_OBJECT_AT_RECORDS_SETTINGS_JSON_PATTERN =
	/Expected an object at \/records\/settings\.json/;

const CANNOT_READ_LINKED_ROOT_RECORD_SETTINGS_JSON_PATTERN =
	/Cannot read a linked root record: settings\.json/;

it("reads an object and gives the requested source for a malformed record", () => {
	assert.deepEqual(
		readRecord("/records/settings.json", () => '{"mode":"module"}'),
		{ mode: "module" },
	);
	assert.throws(
		() => readRecord("/records/settings.json", () => "{"),
		CANNOT_READ_JSON_AT_RECORDS_SETTINGS_SYNTAX_ERROR_PATTERN,
	);
	assert.throws(
		() => readRecord("/records/settings.json", () => "[]"),
		EXPECTED_AN_OBJECT_AT_RECORDS_SETTINGS_JSON_PATTERN,
	);
});

it("reads an ordinary root record and excludes a linked record and an outside path", () => {
	const root = "/records";
	const readText = (path) => {
		assert.equal(path, "/records/settings.json");
		return '{"mode":"module"}';
	};
	assert.deepEqual(
		readRootRecord(root, "settings.json", {
			realPath: (path) => path,
			readText,
		}),
		{ mode: "module" },
	);
	assert.equal(
		resolveRelativePath(root, "/records/settings.json"),
		"settings.json",
	);
	assert.equal(resolveRelativePath(root, "/other/settings.json"), undefined);
	assert.throws(
		() =>
			readRootRecord(root, "settings.json", {
				realPath: () => "/other/settings.json",
				readText,
			}),
		CANNOT_READ_LINKED_ROOT_RECORD_SETTINGS_JSON_PATTERN,
	);
});
