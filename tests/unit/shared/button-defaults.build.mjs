// Read the declared radius from the same Soup build that carries its existing control overrides.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parse, listMarkupNodes } from "../../../src/shared/build/html.mjs";

const soup = process.env.SOUP_DEFAULTS
	? pathToFileURL(process.env.SOUP_DEFAULTS + "/")
	: new URL("../../../dist/cloudsoup/", import.meta.url);
const read = (name) => readFileSync(new URL(name, soup), "utf8");
const css = read("cloudsoup.css");
const RULE = /([^{}]+)\{([^{}]+)\}/g;
const VARIABLE = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.*))?\)$/;
const RADIUS = /^(\d+(?:\.\d+)?|\.\d+)(px|rem)$/;

const rulesFor = (selector) => {
	return [...css.matchAll(RULE)]
		.filter(([, selectors]) =>
			selectors
				.trim()
				.replace(
					/^:is\((\.action-button,\s*\.press-control)\)(.*)$/,
					(_, variants, suffix) =>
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
							.replace(/::?before$/, "::before") === selector,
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
					.map((declaration) => declaration.trim().split(/:\s*/, 2))
					.filter(([, value]) => value !== undefined),
			),
		),
	);
};

const resolveRadius = (value, properties) => {
	const variable = VARIABLE.exec(value);
	if (variable)
		return resolveRadius(properties[variable[1]] ?? variable[2], properties);
	const radius = RADIUS.exec(value);
	assert.ok(radius, "expected a radius in px or rem, received " + value);
	return Number(radius[1]) * (radius[2] === "rem" ? 16 : 1);
};

const radii = [
	[".close.press-control", "close", 999],
	[".icon-btn.press-control", "icon-btn", 999],
	[".action-button", "action-button", 14],
];

describe("built Soup button defaults", () => {
	it("keeps the clear search control round", () => {
		assert.equal(
			resolveRadius(
				declarationsFor([".find .clear"])["border-radius"],
				declarationsFor([":root"]),
			),
			999,
		);
	});
	for (const [selector, className, before] of radii) {
		it(
			"keeps the base radius on the " + className + " control, block and face",
			() => {
				const page = read("networking/elastic-load-balancing/index.html");
				assert.ok(
					[...listMarkupNodes(parse(page))].some((node) =>
						node.attributes?.class?.split(/\s+/).includes(className),
					),
				);
				const action =
					selector === ".action-button" ? ".action-button" : ".press-control";
				const face =
					action === ".action-button"
						? ".action-button > span"
						: ".press-control > .press-face";
				const control = declarationsFor([":root", action, selector]);
				const block = declarationsFor([action + "::before"]);
				const child = declarationsFor([face]);
				assert.deepEqual(
					[control, block, child].map((part) =>
						resolveRadius(part["border-radius"], control),
					),
					[before, before, before],
				);
			},
		);
	}
});
