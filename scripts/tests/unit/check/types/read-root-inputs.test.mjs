import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readRecord,
	readRootRecord,
	resolveRelativePath,
} from "../../../../check/types/read-root-inputs.mjs";

it("reads an object and gives the requested source for a malformed record", () => {
	assert.deepEqual(
		readRecord("/records/settings.json", () => '{"mode":"module"}'),
		{ mode: "module" },
	);
	assert.throws(
		() => readRecord("/records/settings.json", () => "{"),
		/Cannot read JSON at \/records\/settings\.json: SyntaxError/,
	);
	assert.throws(
		() => readRecord("/records/settings.json", () => "[]"),
		/Expected an object at \/records\/settings\.json/,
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
		/Cannot read a linked root record: settings\.json/,
	);
});
