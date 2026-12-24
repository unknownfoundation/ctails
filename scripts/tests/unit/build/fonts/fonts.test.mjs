import assert from "node:assert/strict";
import { it } from "node:test";
import { runFontPublication } from "../../../../build/fonts/fonts.mjs";
import { FONT_FETCH } from "../../../../build/fonts/settings.mjs";
import { buildRecordedFontRequest } from "../../../../shared/testing/fixtures/recorded-font-responses.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";

const ASCENT_OVERRIDE_105_PATTERN = /ascent-override: 105%/;

const INVALID_BESLEY_FACE_PATTERN =
	/besley: Latin face 2: expected a WOFF2 URL and font style/;

const INCOMPLETE_BESLEY_RULE_PATTERN =
	/besley: Latin face 2: expected a complete font-face rule/;

const BESLEY_RESPONSE_FAILURE_PATTERN =
	/besley: Latin face 1: recorded response failed/;

const root = "/font-values";

it("writes only the recorded Latin faces and references their local files", async () => {
	const published = [];
	const result = await runFontPublication(root, FONT_FETCH, {
		request: buildRecordedFontRequest(),
		publish: (destination, values) =>
			published.push({ target: destination, ...values }),
	});

	assert.equal(result.code, 0, result.line);
	assert.equal(
		result.line,
		"6 families, 6 files, fonts.css written with 6 faces",
	);
	assert.equal(published.length, 1);
	const [{ target, faces, fonts }] = published;
	assert.equal(target, `${root}/src/shared/assets/fonts/`);
	const productNames = {
		"atkinson-hyperlegible": "Atkinson Hyperlegible",
		besley: "Besley",
		fraunces: "Fraunces",
		fredoka: "Fredoka",
		outfit: "Outfit",
		"source-serif-4": "Source Serif 4",
	};
	const paths = Object.keys(productNames).map(
		(family) => `${family}/${family}-normal-1.woff2`,
	);
	assert.deepEqual([...fonts.keys()].sort(calculateTextOrder), paths);
	for (const [index, name] of Object.values(productNames).entries())
		assert.deepEqual(
			fonts.get(paths[index]),
			Buffer.from(`complete:/${name}.woff2`),
		);
	const css = faces.join("\n");
	assert.deepEqual(
		[...css.matchAll(/url\(([^)]+)\)/g)]
			.map((match) => match[1])
			.sort(calculateTextOrder),
		paths,
	);
	assert.match(css, ASCENT_OVERRIDE_105_PATTERN);
});

it("keeps the last complete stylesheet and its fonts when a later Latin face fails", async () => {
	const publications = [];
	const run = (mode) =>
		runFontPublication(root, FONT_FETCH, {
			request: buildRecordedFontRequest(mode),
			publish: (target, values) => publications.push({ target, ...values }),
		});
	assert.equal((await run("complete")).code, 0);
	const [previous] = publications;
	assert.ok(previous.faces.length);
	const priorBytes = [...previous.fonts].map(([name, bytes]) => [
		name,
		Buffer.from(bytes),
	]);

	for (const [mode, diagnosis] of [
		["malformed", new RegExp(INVALID_BESLEY_FACE_PATTERN)],
		["unclosed", new RegExp(INCOMPLETE_BESLEY_RULE_PATTERN)],
		["unavailable", new RegExp(BESLEY_RESPONSE_FAILURE_PATTERN)],
	]) {
		const refused = await run(mode);
		assert.equal(refused.code, 1, refused.line);
		assert.match(refused.line, diagnosis);
		assert.deepEqual([...previous.fonts], priorBytes);
		assert.equal(publications.length, 1);
	}
});

const singleFamily = {
	...FONT_FETCH,
	families: { sample: "Sample:ital@1" },
	faceMetrics: {},
};

for (const [source, reason] of [
	[
		new Response("", { status: 503 }),
		/^sample: stylesheet: HTTP Error 503: Service Unavailable$/,
	],
	[
		new Response(new Uint8Array([0xff])),
		/^sample: stylesheet: The encoded data was not valid for encoding utf-8$/,
	],
	[
		new Response("/* Greek only */"),
		/^sample: no Latin face in the stylesheet$/,
	],
]) {
	it(`reports ${reason}`, async () => {
		const result = await runFontPublication(root, singleFamily, {
			request: () => Promise.resolve(source),
			publish: () => assert.fail("published after a stylesheet failure"),
		});
		assert.equal(result.code, 1);
		assert.match(result.line, reason);
	});
}

it("names the italic Latin face in the stylesheet and file inventory", async () => {
	const responses = [
		new Response(
			"/* latin */\n@font-face { font-style: italic; src: url(https://example.test/face.woff2); }",
		),
		new Response(new Uint8Array([11, 12, 13])),
	];
	const published = [];
	const result = await runFontPublication(root, singleFamily, {
		request: () => Promise.resolve(responses.shift()),
		publish: (target, values) => published.push({ target, ...values }),
	});
	assert.deepEqual(result, {
		code: 0,
		line: "1 families, 1 files, fonts.css written with 1 faces",
	});
	assert.deepEqual(published, [
		{
			target: `${root}/src/shared/assets/fonts/`,
			faces: [
				"@font-face { font-style: italic; src: url(sample/sample-italic-1.woff2); }",
			],
			fonts: new Map([
				["sample/sample-italic-1.woff2", Buffer.from([11, 12, 13])],
			]),
		},
	]);
});
