// The built stylesheet of a product restyles the family source link in no rule of its own: the owned geometry properties match the
// family source, and no rule names the link inside another part of the page.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { transformSync } from "esbuild";
import { listTopLevelDelimiters } from "../../../../scripts/shared/delivery/css-declarations.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../src/shared/build/html.mjs";
import { renderSourceLinks } from "../../../../src/shared/sources/source-links.mjs";
import {
	readBuiltSourceLinkStyles,
	SOURCE_LINK_STYLESHEETS,
} from "./read-built-source-link-styles.mjs";

const LI_SVG_PATTERN = /^(?:li|svg)(?=[:.#[]|$)/;

const OWNED_GEOMETRY =
	/^(?:padding(?:-[\w]+)*|border(?:-[\w]+)*|box-sizing|flex-basis|gap|row-gap|column-gap|font(?:-[\w]+)*|line-height|(?:min-|max-)?(?:block|inline)-size|(?:min-|max-)?(?:width|height))$/;
const CLASS = /\.([\w-]+)/g;
const SUBJECT_CONDITION = /:(?:has|not)\((?:[^()]|\([^()]*\))*\)/g;
const FAMILY_FOLDER = new URL("../../../../src/shared/", import.meta.url);
const TEST_LINKS = renderSourceLinks({
	cards: [{ address: "../card/index.html", name: "Guide" }],
	namedCards: true,
	word: () => "(opens a new tab)",
	escape: (text) => text,
});
const FAMILY_CLASSES = new Set(
	[...listMarkupNodes(parseHtml(TEST_LINKS))]
		.map(({ attributes }) => attributes?.class)
		.filter(Boolean),
);

const splitOutsideConditions = (text, punctuation) => {
	const parts = [];
	let start = 0;
	let inAttribute = false;
	for (const index of listTopLevelDelimiters(text, `${punctuation}[]`)) {
		if (text[index] === "[") inAttribute = true;
		else if (text[index] === "]") inAttribute = false;
		else if (!inAttribute) {
			parts.push(text.slice(start, index));
			start = index + 1;
		}
	}
	parts.push(text.slice(start));
	return parts.map((part) => part.trim()).filter(Boolean);
};

const namesSourceClass = (selector) =>
	[...selector.matchAll(CLASS)].some(([, name]) => FAMILY_CLASSES.has(name));

const targetsSourceLink = (selector) => {
	const positive = selector.replace(SUBJECT_CONDITION, "");
	const subject = splitOutsideConditions(positive, " \t\r\n>+~").at(-1);
	return (
		namesSourceClass(subject ?? "") ||
		(LI_SVG_PATTERN.test(subject ?? "") && namesSourceClass(positive))
	);
};

const normalizeCss = (css) =>
	transformSync(css, {
		loader: "css",
		minify: BUNDLE_SETTINGS.minify,
		target: BUNDLE_SETTINGS.target,
	}).code;

const listOwnedDeclarations = (css) => {
	const declarations = [];
	const selectors = [];
	let start = 0;
	for (const index of listTopLevelDelimiters(css, "{};")) {
		const text = css.slice(start, index).trim();
		start = index + 1;
		if (css[index] === "{") {
			selectors.push(
				text.startsWith("@")
					? []
					: splitOutsideConditions(text, ",").filter(targetsSourceLink),
			);
			continue;
		}
		const property = text.slice(0, text.indexOf(":")).trim();
		if (OWNED_GEOMETRY.test(property))
			for (const selector of selectors.at(-1) ?? [])
				declarations.push(`${selector} { ${text} }`);
		if (css[index] === "}") selectors.pop();
	}
	return declarations;
};

const stylesheetText = ({ name, parentPath }) =>
	readFileSync(join(parentPath, name), "utf8");
const familyDeclarations = new Set(
	readdirSync(FAMILY_FOLDER, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile() && entry.name.endsWith(".css"))
		.flatMap((entry) =>
			listOwnedDeclarations(normalizeCss(stylesheetText(entry))),
		),
);
const builtStylesheet = (paths) =>
	process.env.SOURCE_LINK_STYLESHEET_COPY
		? readFileSync(process.env.SOURCE_LINK_STYLESHEET_COPY, "utf8")
		: readBuiltSourceLinkStyles(paths);

for (const [site, paths] of Object.entries(SOURCE_LINK_STYLESHEETS)) {
	it(`${site} uses only family declarations for source-link geometry`, () => {
		const built = listOwnedDeclarations(normalizeCss(builtStylesheet(paths)));

		assert.ok(
			built.some((declaration) => familyDeclarations.has(declaration)),
			site,
		);
		assert.deepEqual(
			built.filter((declaration) => !familyDeclarations.has(declaration)),
			[],
		);
	});
}

const BALLOON_STYLESHEET = new URL(
	"../../../../dist/cloudballoon/cloudballoon.css",
	import.meta.url,
);
const RULE_ABOUT_SOURCE_LINK =
	/([^{}]*\.source-link(?![-\w])[^{}]*)\{[^{}]*\}/g;
// a selector that names the link after an ancestor, as a rule for the link inside the end report’s missed list would
const LINK_INSIDE_AN_ANCESTOR = /[\w\])-]\s+\.source-link(?![-\w])/;

it("the source link in the built Cloud Balloon stylesheet is restyled by no rule that names it inside another part of the page", () => {
	const css = readFileSync(BALLOON_STYLESHEET, "utf8").replace(
		/\/\*[\s\S]*?\*\//g,
		" ",
	);
	const selectors = [...css.matchAll(RULE_ABOUT_SOURCE_LINK)].map(
		([, selector]) => selector.trim(),
	);
	assert.ok(
		selectors.includes(".source-link"),
		"the family’s own rule for the link is in the stylesheet",
	);
	assert.deepEqual(
		selectors.filter((selector) => LINK_INSIDE_AN_ANCESTOR.test(selector)),
		[],
	);
});
