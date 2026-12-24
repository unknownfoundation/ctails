// The built Soup controls join the product markup to the family button styles.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";

const ACTION_BUTTON_PRESS_CONTROL_PATTERN =
	/^:is\((\.action-button,\s*\.press-control)\)(.*)$/;

const BEFORE_PATTERN = /::?before$/;

const TRIM_PATTERN = /:\s*/;

const WHITESPACE_PATTERN = /\s+/;

const soup = process.env.SOUP_DEFAULTS
	? pathToFileURL(`${process.env.SOUP_DEFAULTS}/`)
	: new URL("../../../dist/cloudsoup/", import.meta.url);

const read = (name) => readFileSync(new URL(name, soup), "utf8");

const css = read("cloudsoup.css");

const RULE = /([^{}]+)\{([^{}]+)\}/g;

const VARIABLE = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.*))?\)$/;

const RADIUS = /^(\d+(?:\.\d+)?|\.\d+)(px|rem)$/;

const ROOT_FONT_PIXELS = 16;

const ROUND_CONTROL_RADIUS_PIXELS = 999;

const ACTION_BUTTON_RADIUS_PIXELS = 14;

const rulesFor = (selector) => {
	return [...css.matchAll(RULE)]
		.filter(([, selectors]) =>
			selectors
				.trim()
				.replace(ACTION_BUTTON_PRESS_CONTROL_PATTERN, (_, variants, suffix) =>
					variants
						.split(",")
						.map((variant) => variant.trim() + suffix)
						.join(","),
				)
				.split(",")
				.some(
					(name) =>
						name
							.trim()
							.replace(/\s*>\s*/g, " > ")
							.replace(BEFORE_PATTERN, "::before") === selector,
				),
		)
		.map(([, , declarations]) => declarations);
};

const declarationsFor = (selectors) => {
	return Object.fromEntries(
		selectors.flatMap((selector) =>
			rulesFor(selector).flatMap((rule) =>
				rule
					.split(";")
					.map((declaration) => declaration.trim().split(TRIM_PATTERN, 2))
					.filter(([, value]) => value !== undefined),
			),
		),
	);
};

const resolveRadius = (value, properties) => {
	const resolveValue = (radiusValue) => {
		const variable = VARIABLE.exec(radiusValue);
		if (variable) return resolveValue(properties[variable[1]] ?? variable[2]);
		const radius = RADIUS.exec(radiusValue);
		assert.ok(
			radius,
			`expected a radius in px or rem, received ${radiusValue}`,
		);
		return Number(radius[1]) * (radius[2] === "rem" ? ROOT_FONT_PIXELS : 1);
	};
	return resolveValue(value);
};

const radii = [
	[".close.press-control", "close", ROUND_CONTROL_RADIUS_PIXELS],
	[".icon-button.press-control", "icon-button", ROUND_CONTROL_RADIUS_PIXELS],
	[".action-button", "action-button", ACTION_BUTTON_RADIUS_PIXELS],
];

describe("built Soup button defaults", () => {
	it("keeps the clear search control round", () => {
		assert.equal(
			resolveRadius(
				declarationsFor([".find .clear"])["border-radius"],
				declarationsFor([":root"]),
			),
			ROUND_CONTROL_RADIUS_PIXELS,
		);
	});
	for (const [selector, className, before] of radii) {
		it(`keeps the base radius on the ${className} control, block and face`, () => {
			const page = read("networking/elastic-load-balancing/index.html");
			assert.ok(
				[...listMarkupNodes(parseHtml(page))].some((node) =>
					node.attributes?.class?.split(WHITESPACE_PATTERN).includes(className),
				),
			);
			const action =
				selector === ".action-button" ? ".action-button" : ".press-control";
			const face =
				action === ".action-button"
					? ".action-button > span"
					: ".press-control > .press-face";
			const control = declarationsFor([":root", action, selector]);
			const block = declarationsFor([`${action}::before`]);
			const child = declarationsFor([face]);
			assert.deepEqual(
				[control, block, child].map((part) =>
					resolveRadius(part["border-radius"], control),
				),
				[before, before, before],
			);
		});
	}
});
