// Read the declared radius from the same Soup build that carries its existing control overrides.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parse, walk } from "../../../scripts/check/html.mjs";

const soup = process.env.SOUP_DEFAULTS
	? pathToFileURL(process.env.SOUP_DEFAULTS + "/")
	: new URL("../../../dist/cloudsoup/", import.meta.url);
const read = (name) => readFileSync(new URL(name, soup), "utf8");
const css = read("cloudsoup.css");
const RULE = /([^{}]+)\{([^{}]+)\}/g;
const VARIABLE = /^var\((--[\w-]+)(?:,\s*(.*))?\)$/;

function rulesFor(selector) {
	return [...css.matchAll(RULE)]
		.filter(([, selectors]) =>
			selectors
				.trim()
				.replace(/^:is\((\.btn, \.pr)\)(.*)$/, (_, variants, suffix) =>
					variants
						.split(", ")
						.map((variant) => variant + suffix)
						.join(","),
				)
				.split(",")
				.some((name) => name.trim() === selector),
		)
		.map(([, , declarations]) => declarations);
}

function declarationsFor(selectors) {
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
}

function resolveRadius(value, properties) {
	const variable = VARIABLE.exec(value);
	if (!variable)
		return (value?.endsWith("rem") ? 16 : 1) * Number.parseFloat(value);
	return resolveRadius(properties[variable[1]] ?? variable[2], properties);
}

const radii = [
	[".close.pr", "close", 999],
	[".icon-btn.pr", "icon-btn", 999],
	[".btn", "btn", 14],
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
					[...walk(parse(page))].some((node) =>
						node.attributes?.class?.split(/\s+/).includes(className),
					),
				);
				const action = selector === ".btn" ? ".btn" : ".pr";
				const face = action === ".btn" ? ".btn > span" : ".pr > .pr-face";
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
