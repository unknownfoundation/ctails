// The built stylesheet of a product restyles the family source link in no rule of its own: the owned geometry properties match the
// family source, and the product stylesheets leave source-chip styling to the family.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { it } from "node:test";
import { transformSync } from "esbuild";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import {
	listTopLevelDelimiters,
	readDeclarations,
} from "../../../../scripts/shared/delivery/css-declarations.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../src/shared/build/html.mjs";
import { renderSourceLinks } from "../../../../src/shared/sources/source-links.mjs";
import { buildAnswerSourceLinks } from "../../../../src/shared/sources/source-policy.mjs";
import {
	readBuiltSourceLinkStyles,
	SOURCE_LINK_STYLESHEETS,
} from "./read-built-source-link-styles.mjs";

const HEADING_ELEMENT_PATTERN = /^h[1-6]$/;

const RAW_ADDRESS_PATTERN = /(?:https?:\/\/|\bgithub\.com\/)\S+/i;

const LI_SVG_PATTERN = /^(?:li|svg)(?=[:.#[]|$)/;

const OWNED_GEOMETRY =
	/^(?:padding(?:-[\w]+)*|border(?:-[\w]+)*|box-sizing|flex-basis|gap|row-gap|column-gap|font(?:-[\w]+)*|line-height|(?:min-|max-)?(?:block|inline)-size|(?:min-|max-)?(?:width|height))$/;

const CLASS = /\.([\w-]+)/g;

const SUBJECT_CONDITION = /:(?:has|not)\((?:[^()]|\([^()]*\))*\)/g;

const FAMILY_FOLDER = new URL("../../../../src/shared/", import.meta.url);

const TEST_LINKS = renderSourceLinks({
	sources: buildAnswerSourceLinks({
		cards: [{ address: "../card/index.html", name: "Guide" }],
		namedCards: true,
	}),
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

// Soup places its retirement-part links in column 4 and stacks them in column 1 at the tight layout.
const PLACEMENT_PROPERTIES = new Set(["grid-column"]);

for (const site of Object.keys(SOURCE_LINK_STYLESHEETS)) {
	it(`${site} leaves source-chip styling to the family`, () => {
		const folder = fileURLToPath(
			new URL(`../../../../src/${site}/`, import.meta.url),
		);
		const findings = [];
		for (const entry of readdirSync(folder, {
			recursive: true,
			withFileTypes: true,
		})) {
			if (!(entry.isFile() && entry.name.endsWith(".css"))) continue;
			const path = relative(folder, join(entry.parentPath, entry.name));
			for (const { selector, property, value } of readDeclarations(
				normalizeCss(stylesheetText(entry)),
			)) {
				for (const part of splitOutsideConditions(selector, ",")) {
					const positive = part.replace(SUBJECT_CONDITION, "");
					if (
						!PLACEMENT_PROPERTIES.has(property) &&
						targetsSourceLink(part) &&
						[...positive.matchAll(CLASS)].some(
							([, name]) => name === "source-link",
						)
					)
						findings.push(`${path}: ${part} { ${property}: ${value} }`);
				}
			}
		}
		assert.deepEqual(findings, []);
	});
}

it("each Sunset schedule tile holds only the source link it places", () => {
	const markup = readFileSync(
		new URL("../../../../dist/cloudsunset/index.html", import.meta.url),
		"utf8",
	);
	const schedules = [...listMarkupNodes(parseHtml(markup))].filter((node) =>
		node.attributes?.class?.split(" ").includes("section-lists"),
	);
	const tiles = schedules.flatMap((schedule) =>
		[...listMarkupNodes(schedule)].filter((node) => node.name === "li"),
	);
	assert.ok(tiles.length > 0);
	for (const tile of tiles) {
		const children = tile.children.filter(
			(node) => node.type !== "text" || node.text.trim(),
		);
		assert.equal(children.length, 1);
		assert.equal(children[0].name, "a");
		assert.ok(children[0].attributes.class.split(" ").includes("source-link"));
	}
});

const dist = new URL("../../../../dist/", import.meta.url);

const pages = readdirSync(dist, {
	recursive: true,
	withFileTypes: true,
}).filter((entry) => entry.isFile() && entry.name.endsWith(".html"));

it("every public page places source links outside its headings and keeps raw addresses in their allowed reading contexts", () => {
	assert.ok(pages.length > 0);
	for (const file of pages) {
		const nodes = [
			...listMarkupNodes(
				parseHtml(readFileSync(join(file.parentPath, file.name), "utf8")),
			),
		];
		for (const node of nodes) {
			if (HEADING_ELEMENT_PATTERN.test(node.name ?? "")) {
				const marked = [...listMarkupNodes(node)].filter(
					(child) =>
						child.name === "a" &&
						child.attributes?.class
							?.split(" ")
							.some((name) =>
								["source-link", "source-list-link", "web-search-mark"].includes(
									name,
								),
							),
				);
				assert.equal(marked.length, 0, file.name);
			}
			if (node.type !== "text" || !RAW_ADDRESS_PATTERN.test(node.text))
				continue;
			const parent = node.parent;
			if (["script", "style"].includes(parent.name)) continue;
			assert.ok(
				parent.attributes?.["data-field"]?.endsWith(".credit") ||
					parent.attributes?.class === "source-address",
				`${file.name}: ${node.text}`,
			);
		}
		for (const link of nodes.filter(
			(node) =>
				node.name === "a" &&
				node.attributes?.class?.split(" ").includes("source-list-link"),
		)) {
			assert.equal(
				readTextContent(link).trim(),
				link.attributes.href,
				file.name,
			);
		}
	}
});

it("public pages show the family link classes and no source quotations", () => {
	const shownClasses = new Set();
	const publicPages = pages.filter((file) => file.name !== "review-cases.html");
	assert.ok(publicPages.length > 0);
	for (const file of publicPages) {
		const nodes = [
			...listMarkupNodes(
				parseHtml(readFileSync(join(file.parentPath, file.name), "utf8")),
			),
		];
		assert.deepEqual(
			nodes.filter(
				(node) =>
					["q", "blockquote"].includes(node.name) ||
					node.attributes?.["data-field"]?.includes(".quotes["),
			),
			[],
			file.name,
		);
		for (const anchor of nodes.filter((node) => node.name === "a"))
			for (const name of anchor.attributes.class?.split(" ") ?? [])
				shownClasses.add(name);
	}
	for (const name of ["source-link", "source-list-link", "web-search-mark"])
		assert.ok(shownClasses.has(name), name);
});
