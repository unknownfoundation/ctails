// Draws product wordmarks from checked-in fonts and writes them as masks in the navigation stylesheet.
// Usage: <shared folder>
import "../../shared/node/require-node-version.mjs";
import {
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { WORDMARK_SETTINGS } from "./read-wordmark-settings.mjs";
import { buildWordmarkStylesheet } from "./build-wordmark-stylesheet.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";

/**
 * @param {string} path
 * @param {{shaper: typeof import("harfbuzzjs"), decompress: typeof import("woff2-encoder/decompress").default}} tools
 * @param {(path: string) => Buffer} readBytes
 */
const readWordmarkFont = async (path, { shaper, decompress }, readBytes) => {
	const decoded = await decompress(readBytes(path));
	const face = new shaper.Face(new shaper.Blob(decoded));

	/**
	 * @param {Record<string, number>} axes
	 * @param {string} text
	 * @param {{features: Record<string, boolean>, spaceCodePoint: number}} settings
	 */
	const buildWordGlyphs = (axes, text, { features, spaceCodePoint }) => {
		const font = new shaper.Font(face);
		const variations = Object.entries(axes).map(
			([tag, value]) => new shaper.Variation(tag, value),
		);
		const featuresToApply = Object.entries(features).map(
			([tag, enabled]) => new shaper.Feature(tag, Number(enabled)),
		);
		const buffer = new shaper.Buffer();
		const spaceGlyph = font.nominalGlyph(spaceCodePoint);

		if (spaceGlyph === undefined) throw Error(`No space glyph in ${path}`);
		font.setVariations(variations);
		buffer.addText(text);
		buffer.guessSegmentProperties();
		shaper.shape(font, buffer, featuresToApply);

		const positions = buffer.getGlyphPositions();
		const glyphs = buffer.getGlyphInfos().map(({ codepoint }, index) => {
			if (codepoint === 0) throw Error(`Missing glyph for ${text} in ${path}`);

			return { ...positions[index], commands: font.glyphToJson(codepoint) };
		});

		return {
			unitsPerEm: face.upem,
			glyphs,
			space: font.glyphHAdvance(spaceGlyph),
		};
	};

	return buildWordGlyphs;
};

/**
 * @param {string} target
 * @param {string} stylesheet
 * @param {Pick<typeof WORDMARK_SETTINGS, "stagingPrefix">} settings
 */
const publishWordmarkStylesheet = (target, stylesheet, settings) => {
	const stage = mkdtempSync(join(dirname(target), settings.stagingPrefix));

	try {
		const file = join(stage, basename(target));
		writeFileSync(file, stylesheet);
		renameSync(file, target);
	} finally {
		rmSync(stage, { recursive: true, force: true });
	}
};

/** @param {string[]} args */
export const runWordmarkCommand = async (
	[shared, ...extra],
	{
		command = process.argv[1],
		readBytes = readFileSync,
		publish = publishWordmarkStylesheet,
		settings = WORDMARK_SETTINGS,
	} = {},
) => {
	if (!shared || extra.length)
		return {
			code: 2,
			problem: "usage: node " + command + " <shared folder>",
			drawings: [],
		};
	try {
		const [shaper, { default: decompress }] = await Promise.all([
			import("harfbuzzjs"),
			import("woff2-encoder/decompress"),
		]);
		const root = resolve(shared);
		const { stylesheet, drawings } = await buildWordmarkStylesheet(
			settings,
			/** @param {string} file */
			(file) =>
				readWordmarkFont(
					join(root, settings.fontFolder, file),
					{ shaper, decompress },
					readBytes,
				),
		);
		publish(join(root, settings.stylesheet), stylesheet, settings);
		return { code: 0, drawings };
	} catch (error) {
		return {
			code: 1,
			problem: error instanceof Error ? error.message : String(error),
			drawings: [],
		};
	}
};

if (import.meta.main) {
	const { code, problem, drawings } = await runWordmarkCommand(
		process.argv.slice(2),
	);
	if (code !== 0) writeProblemLine(problem);
	for (const drawing of drawings) writeOutputLine(drawing);
	process.exitCode = code;
}
