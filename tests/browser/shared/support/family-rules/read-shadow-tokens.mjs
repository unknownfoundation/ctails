// Read palette evidence through the caller so rooted checks measure the same input.
import { join } from "node:path";
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";

const SHADOW = "--shadow";

const HEX_COLOR = /^#[\da-f]{6}$/i;

const isComment = (row) =>
	typeof row?.$comment === "string" &&
	!Object.hasOwn(row, "name") &&
	!Object.hasOwn(row, "selector");

const readPaletteShadowTokens = (blocks, findings) => {
	const tokens = [];

	for (const { block, at, file } of blocks) {
		if (!Array.isArray(block.tokens)) {
			findings.push(`${file}: ${at}.tokens must be an array`);
			continue;
		}
		for (const [index, token] of block.tokens.entries()) {
			if (isComment(token)) continue;
			if (typeof token?.name !== "string" || !token.name.trim())
				findings.push(`${file}: ${at}.tokens[${index}] must name a token`);
			else if (token.name === SHADOW) tokens.push(token);
		}
	}

	return tokens;
};

export const readWindowShadowTokens = (
	root,
	products,
	{ readFileText, paletteFiles },
) => {
	const colors = new Map();
	const findings = [];
	const entries = [];

	for (const file of paletteFiles) {
		try {
			const { items } = readSourceRecord(readFileText(join(root, file)));
			if (!Array.isArray(items)) throw new Error("expected a list of palettes");
			for (const [index, block] of items.entries())
				if (!isComment(block))
					entries.push({ block, at: `items[${index}]`, file });
		} catch (error) {
			return {
				colors,
				findings: [`${file}: ${error.message}`],
				palettes: 0,
			};
		}
	}

	const namedEntries = entries.filter(({ block, at, file }) => {
		if (typeof block?.selector === "string" && block.selector.trim())
			return true;
		findings.push(`${file}: ${at} must name a palette selector`);

		return false;
	});

	if (!namedEntries.length && entries.length)
		return { colors, findings, palettes: 0 };

	let palettes = 0;

	for (const product of products) {
		const blocks = namedEntries.filter(
			({ block }) => block.selector === `[data-product="${product}"]`,
		);
		palettes += Number(blocks.length > 0);
		const tokens = readPaletteShadowTokens(blocks, findings);
		const [token] = tokens;
		if (
			tokens.length !== 1 ||
			token.$type !== "color" ||
			typeof token.$value !== "string" ||
			!HEX_COLOR.test(token.$value.trim())
		) {
			const file = blocks[0]?.file ?? paletteFiles[0];
			findings.push(
				`${file}: [data-product="${product}"] needs one ${SHADOW} colour token`,
			);
		} else {
			colors.set(product, token.$value);
		}
	}

	return { colors, findings, palettes };
};

// Every palette fragment can contribute a token to a product's cascade.
export const PALETTE_FILES = Object.freeze([
	"src/shared/tokens/soup-palette.tokens.mjs",
	"src/shared/tokens/balloon-palette.tokens.mjs",
	"src/shared/tokens/forest-palette.tokens.mjs",
	"src/shared/tokens/sunset-palette.tokens.mjs",
	"src/shared/tokens/palette-variants.tokens.mjs",
]);
