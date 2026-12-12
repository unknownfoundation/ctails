// The source link is a chip of the family: smaller than a button, and on all four sites no smaller than the WCAG 2.2 minimum
// target of 24 px (success criterion 2.5.8), which the family's chip height token holds.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const WCAG_MINIMUM_TARGET_PX = 24;
const BUTTON_TARGET_PX = 44;
const PIXELS_PER_REM = 16;
const CHIP_HEIGHT_TOKEN = "--s-6";
const SIZE_PROPERTIES = [
	"min-block-size",
	"min-height",
	"block-size",
	"height",
	"max-block-size",
	"max-height",
];
const STYLESHEETS = {
	cloudballoon: ["dist/cloudballoon/cloudballoon.css"],
	cloudforest: ["cloudforest", "components", "screens", "table"].map(
		(name) => "dist/cloudforest/" + name + ".css",
	),
	cloudsoup: ["dist/cloudsoup/cloudsoup.css"],
	cloudsunset: ["dist/cloudsunset/cloudsunset.css"],
};

const read = (paths) =>
	paths
		.map((path) =>
			readFileSync(new URL("../../../" + path, import.meta.url), "utf8"),
		)
		.join("\n")
		.replace(/\/\*[\s\S]*?\*\//g, " ");

function pixelsOf(css, value) {
	const text = value.trim();
	const token = /^var\((--[\w-]+)\)$/.exec(text);
	if (token) {
		const declared = new RegExp(token[1] + "\\s*:\\s*([^;}]+)[;}]").exec(css);
		assert.ok(declared, "the token " + token[1] + " is declared");
		return pixelsOf(css, declared[1]);
	}
	const length = /^([\d.]+)(rem|px)$/.exec(text);
	assert.ok(length, "a size this test can read: " + text);
	return Number(length[1]) * (length[2] === "rem" ? PIXELS_PER_REM : 1);
}

// A selector is about the link itself when the link is its last compound, with or without pseudo-classes after it.
function isAboutSourceLink(selector) {
	const subject = selector.trim().replace(/(:[\w-]+(\([^)]*\))?)+$/, "");
	return (
		/(^|[\s>+~])\.source-link$/.test(subject) ||
		/(^|[\s>+~]):is\([^)]*\.source-link[^)]*\)$/.test(subject)
	);
}

function sizesOfSourceLink(css) {
	const sizes = [];
	for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		if (!selectors.split(/,(?![^(]*\))/).some(isAboutSourceLink)) continue;
		for (const [, property, value] of body.matchAll(
			/([\w-]+)\s*:\s*([^;]+)/g,
		)) {
			if (SIZE_PROPERTIES.includes(property))
				sizes.push({ property, pixels: pixelsOf(css, value) });
		}
	}
	return sizes;
}

describe("The size of a source link", () => {
	it("is the chip height token, under a button and not under the WCAG 2.2 minimum target", () => {
		const css = read(STYLESHEETS.cloudsoup);
		const chip = pixelsOf(css, "var(" + CHIP_HEIGHT_TOKEN + ")");
		assert.ok(
			chip >= WCAG_MINIMUM_TARGET_PX && chip < BUTTON_TARGET_PX,
			"the chip is " + chip + " px",
		);
	});

	for (const [site, path] of Object.entries(STYLESHEETS)) {
		it(
			"has a minimum height of the chip token and no height under the WCAG minimum in " +
				site,
			() => {
				const sizes = sizesOfSourceLink(read(path));
				assert.ok(
					sizes.some(
						(size) =>
							size.property === "min-block-size" &&
							size.pixels >= WCAG_MINIMUM_TARGET_PX,
					),
					site + " gives the link no minimum height",
				);
				assert.deepEqual(
					sizes.filter((size) => size.pixels < WCAG_MINIMUM_TARGET_PX),
					[],
					site + " sets a height under the minimum",
				);
			},
		);
	}
});
