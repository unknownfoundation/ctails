// The built style bundles connect the family source-link height to every product.
import assert from "node:assert/strict";
import {
	readBuiltSourceLinkStyles,
	SOURCE_LINK_STYLESHEETS,
} from "./read-built-source-link-styles.mjs";
import { describe, it } from "node:test";

const SELECTORS_PATTERN = /,(?![^(]*\))/;

const VAR_PATTERN = /^var\((--[\w-]+)\)$/;

const REM_PX_PATTERN = /^([\d.]+)(rem|px)$/;

const TRIM_PATTERN = /(:[\w-]+(\([^)]*\))?)+$/;

const SOURCE_LINK_PATTERN = /(^|[\s>+~])\.source-link$/;

const SOURCE_LINK_EXPRESSION = /(^|[\s>+~]):is\([^)]*\.source-link[^)]*\)$/;

const WCAG_MINIMUM_TARGET_PX = 24;

const BUTTON_TARGET_PX = 44;

const PIXELS_PER_REM = 16;

const CHIP_HEIGHT_TOKEN = "--space-6";

const SIZE_PROPERTIES = [
	"min-block-size",
	"min-height",
	"block-size",
	"height",
	"max-block-size",
	"max-height",
];

const pixelsOf = (css, value) => {
	const text = value.trim();
	const token = VAR_PATTERN.exec(text);
	if (token) {
		const declared = new RegExp(`${token[1]}\\s*:\\s*([^;}]+)[;}]`).exec(css);
		assert.ok(declared, `the token ${token[1]} is declared`);
		return pixelsOf(css, declared[1]);
	}
	const length = REM_PX_PATTERN.exec(text);
	assert.ok(length, `a size this test can read: ${text}`);
	return Number(length[1]) * (length[2] === "rem" ? PIXELS_PER_REM : 1);
};

// A selector is about the link itself when the link is its last compound, with or without pseudo-classes after it.
const isAboutSourceLink = (selector) => {
	const subject = selector.trim().replace(TRIM_PATTERN, "");
	return (
		SOURCE_LINK_PATTERN.test(subject) || SOURCE_LINK_EXPRESSION.test(subject)
	);
};

const sizesOfSourceLink = (css) => {
	const sizes = [];
	for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		if (!selectors.split(SELECTORS_PATTERN).some(isAboutSourceLink)) continue;
		for (const [, property, value] of body.matchAll(
			/([\w-]+)\s*:\s*([^;]+)/g,
		)) {
			if (SIZE_PROPERTIES.includes(property))
				sizes.push({ property, pixels: pixelsOf(css, value) });
		}
	}
	return sizes;
};

describe("The size of a source link", () => {
	it("is the chip height token, under a button and not under the WCAG 2.2 minimum target", () => {
		const css = readBuiltSourceLinkStyles(SOURCE_LINK_STYLESHEETS.cloudsoup);
		const chip = pixelsOf(css, `var(${CHIP_HEIGHT_TOKEN})`);
		assert.ok(
			chip >= WCAG_MINIMUM_TARGET_PX && chip < BUTTON_TARGET_PX,
			`the chip is ${chip} px`,
		);
	});

	for (const [site, path] of Object.entries(SOURCE_LINK_STYLESHEETS)) {
		it(
			"has a minimum height of the chip token and no height under the WCAG minimum in " +
				site,
			() => {
				const sizes = sizesOfSourceLink(readBuiltSourceLinkStyles(path));
				assert.ok(
					sizes.some(
						(size) =>
							size.property === "min-block-size" &&
							size.pixels >= WCAG_MINIMUM_TARGET_PX,
					),
					`${site} gives the link no minimum height`,
				);
				assert.deepEqual(
					sizes.filter((size) => size.pixels < WCAG_MINIMUM_TARGET_PX),
					[],
					`${site} sets a height under the minimum`,
				);
			},
		);
	}
});
