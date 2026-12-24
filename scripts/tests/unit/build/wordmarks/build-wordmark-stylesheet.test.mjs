// The glyph placements and mask metrics are observable in the generated stylesheet.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildWordmarkStylesheet } from "../../../../build/wordmarks/build-wordmark-stylesheet.mjs";

const SAMPLE_WORDMARK_SCALE_PATTERN =
	/\.fam-sample \{\n\t--wordmark-cloud-width: 0\.98;\n\t--wordmark-word-width: 1;\n\t--wordmark-height: 1\.25;\n\t--wordmark-descent: -0\.3;\n\t--wordmark-space: 0\.25;/;

const WORDMARK_SAMPLE_DIMENSIONS_PATTERN = /^sample \d+ \d+$/;

const BASE_WORDMARK_SCALE_PATTERN =
	/\.fam-base \{\n\s*--wordmark-cloud-width: 1;\n\s*--wordmark-word-width: 1;\n\s*--wordmark-height: 1\.2;\n\s*--wordmark-descent: -0\.3;\n\s*--wordmark-space: 0\.2;/;

const SMALLER_WORDMARK_SCALE_PATTERN =
	/\.fam-smaller \{\n\s*--wordmark-cloud-width: 0\.9;\n\s*--wordmark-word-width: 0\.9;\n\s*--wordmark-height: 1\.2;\n\s*--wordmark-descent: -0\.3;\n\s*--wordmark-space: 0\.18;/;

it("keeps the varied outlines and the kerned advances inside a shared line box", async () => {
	const requests = [];

	const buildFixtureGlyphs = (axes, text, { features, spaceCodePoint }) => {
		const commands = [
			{ type: "M", values: [0.5, 0.5] },
			{ type: "L", values: [25.5, axes.wght / 10 + 0.5] },
		];

		requests.push(axes);
		assert.equal(features.kern, true);
		assert.equal(spaceCodePoint, 32);

		return {
			unitsPerEm: 1000,
			space: 250,
			glyphs: [
				{
					commands,
					xOffset: 0,
					yOffset: 0,
					xAdvance: text === "Cloud" ? 480 : 500,
					yAdvance: 0,
				},
				{ commands, xOffset: 10, yOffset: 0, xAdvance: 500, yAdvance: 0 },
			],
		};
	};
	const settings = {
		provenance: "/* Draw outlines for the bar. */",
		cloud: "Cloud",
		ascent: 0.95,
		descent: -0.3,
		svgUnitsPerEm: 1000,
		metricPrecision: 3,
		spaceCodePoint: 32,
		features: Object.freeze({ kern: true }),
		faces: {
			sample: {
				file: "face.woff2",
				light: { wght: 400, opsz: 16 },
				heavy: { wght: 800, opsz: 16 },
				word: "Sample",
			},
		},
	};
	const { stylesheet, drawings } = await buildWordmarkStylesheet(
		settings,
		(file) => {
			assert.equal(file, "face.woff2");

			return buildFixtureGlyphs;
		},
	);
	const decoded = decodeURIComponent(stylesheet);

	assert.deepEqual(requests, [
		{ wght: 400, opsz: 16 },
		{ wght: 800, opsz: 16 },
	]);
	assert.match(stylesheet, SAMPLE_WORDMARK_SCALE_PATTERN);
	assert.ok(
		decoded.includes(
			"viewBox='0 -950 980 1250'><path d='M0 0L26 -40 M490 0L516 -40'/>",
		),
		decoded,
	);
	assert.ok(
		decoded.includes(
			"viewBox='0 -950 1000 1250'><path d='M0 0L26 -80 M510 0L536 -80'/>",
		),
		decoded,
	);
	assert.match(drawings[0], WORDMARK_SAMPLE_DIMENSIONS_PATTERN);
});

it("scales the lettering and horizontal metrics while keeping the common line box", async () => {
	const readFont = () => () => ({
		unitsPerEm: 1000,
		space: 200,
		glyphs: [
			{
				commands: [{ type: "L", values: [100, 100] }],
				xOffset: 0,
				yOffset: 0,
				xAdvance: 1000,
				yAdvance: 0,
			},
		],
	});
	const face = { file: "outline.woff2", light: {}, heavy: {}, word: "Mark" };
	const settings = {
		provenance: "/* Two scales share a line box. */",
		cloud: "Cloud",
		ascent: 0.9,
		descent: -0.3,
		svgUnitsPerEm: 1000,
		metricPrecision: 3,
		spaceCodePoint: 32,
		features: {},
		faces: { base: face, smaller: { ...face, scale: 0.9 } },
	};
	const { stylesheet } = await buildWordmarkStylesheet(settings, readFont);
	const decoded = decodeURIComponent(stylesheet);
	assert.match(decoded, BASE_WORDMARK_SCALE_PATTERN);
	assert.match(decoded, SMALLER_WORDMARK_SCALE_PATTERN);
	assert.ok(
		decoded.includes("viewBox='0 -900 1000 1200'><path d='L100 -100'/>"),
	);
	assert.ok(decoded.includes("viewBox='0 -900 900 1200'><path d='L90 -90'/>"));
});
