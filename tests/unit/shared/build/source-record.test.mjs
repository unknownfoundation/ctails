import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isSourceRecordFile,
	readSourceRecord,
	readSourceRecordModule,
	renderSourceRecord,
	resolveSourceRecordPath,
	SourceRecordShapeError,
} from "../../../../src/shared/build/source-record.mjs";

it("keeps the record-shape error for a valid module with a nonliteral export", () => {
	assert.throws(
		() => readSourceRecord("export default { answer: getAnswer() };"),
		{
			name: "SyntaxError",
			message: "Source record export must contain only record values",
		},
	);
});

it("reads a single literal export including nested arrays, quoted keys and negative figures", () => {
	assert.deepEqual(
		readSourceRecord(
			'export default { name: "Guide", "part-label": [null, true, false, 1, -2, {}] };',
		),
		{ name: "Guide", "part-label": [null, true, false, 1, -2, {}] },
	);
});

it("refuses record syntax that requires an expression, inherited name, or executable property", () => {
	for (const source of [
		"export default { ...other };",
		"export default { get title() { return 'Guide'; } };",
		"export default { ['title']: 'Guide' };",
		"export default { title };",
		"export default { title() {} };",
		"export default { __proto__: null };",
		"export default { title: +2 };",
		"export default { title: -title };",
		"export default { title: -true };",
		"export default { title: /text/ };",
	])
		assert.throws(() => readSourceRecordModule(source), SourceRecordShapeError);
});

it("accepts only a single default export as a module record", () => {
	assert.deepEqual(readSourceRecordModule("export default null;"), {
		value: null,
	});
	assert.equal(
		readSourceRecordModule("export const title = 'default';"),
		undefined,
	);
	assert.equal(
		readSourceRecordModule("const declaration = 1; export default {};"),
		undefined,
	);
	assert.equal(readSourceRecordModule("export default"), undefined);
	assert.equal(readSourceRecordModule('{"title":"default"}'), undefined);
});

it("preserves existing module paths and uses a JSON alternate only when available", () => {
	const paths = new Set(["guide.mjs", "parts.json"]);
	const exists = (file) => paths.has(file);

	assert.equal(resolveSourceRecordPath("guide.mjs", exists), "guide.mjs");
	assert.equal(resolveSourceRecordPath("parts.mjs", exists), "parts.json");
	assert.equal(resolveSourceRecordPath("missing.mjs", exists), "missing.mjs");
	assert.equal(resolveSourceRecordPath("preview.html", exists), "preview.html");
	assert.deepEqual(
		["guide.mjs", "parts.json", "preview.html"].map(isSourceRecordFile),
		[true, true, false],
	);
});

it("keeps an existing module path when the equivalent JSON file exists", () => {
	const paths = new Set(["guide.mjs", "guide.json"]);
	assert.equal(
		resolveSourceRecordPath("guide.mjs", (file) => paths.has(file)),
		"guide.mjs",
	);
});

it("keeps a non-module path even if it shares a stem with an existing JSON file", () => {
	assert.equal(
		resolveSourceRecordPath("guide.txt", (file) => file === "guide.json"),
		"guide.txt",
	);
});

it("writes one default export with the requested indentation", () => {
	assert.equal(
		renderSourceRecord({ title: "Guide" }, "  "),
		'export default {\n  "title": "Guide"\n};\n',
	);
});

it("falls back to JSON when the source includes the module markers as text", () => {
	assert.deepEqual(readSourceRecord('{"text":"export default"}'), {
		text: "export default",
	});
});
