// Read the article, its field marks.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	parseHtml,
	listMarkupNodes,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { buildDomId } from "../../../src/shared/addresses/addresses.mjs";
import { NOT_SHOWN } from "./unshown.mjs";

const DIST = fileURLToPath(new URL("../../../dist/", import.meta.url));

const TEMPLATE = /<template\b[\s\S]*?<\/template>/g;

// a built page, as a reader gets it: the template the search clones its rows from is no part of what it shows
const built = (path) => {
	const file = `${DIST}${path}`;
	assert.ok(
		existsSync(file),
		`${path} is not built (node scripts/build/product/product.mjs cloudsoup)`,
	);
	return readFileSync(file, "utf8").replace(TEMPLATE, "");
};

// every { text, ref } at any depth of an adapted value, with the path the adapter hands it by, the row it is of, the
// value that holds it and the section it stands in
function* texts(
	value,
	path,
	context = { row: null, owner: null, section: null },
) {
	if (value === null || typeof value !== "object") return;
	const row =
		typeof value.kind === "string" && "claim" in value ? value : context.row;
	// a section of a card has a form and its lines or its items; an area has a form too, and neither
	const section =
		typeof value.form === "string" && ("lines" in value || "items" in value)
			? value
			: context.section;
	if (typeof value.text === "string" && typeof value.ref === "string")
		yield { ...value, path, row, owner: context.owner, section };
	for (const [key, member] of Object.entries(value)) {
		if (key === "quote" || key === "quotes") continue;
		yield* texts(
			member,
			Array.isArray(value) ? `${path}[${key}]` : `${path}.${key}`,
			{ row, owner: value, section },
		);
	}
}

// the entry of NOT_SHOWN that excuses a text the page does not show, or none
const excuse = ({ path, owner, section, form, card }) =>
	NOT_SHOWN.find(
		(entry) =>
			entry.path.test(path) &&
			entry.holds(owner, section, { form, card, path }),
	);

// Compare a service to its own article. A shared sidebar, neighbouring card or search result cannot satisfy its marks.
const cardArticle = (html, card) => {
	const main = [...listMarkupNodes(parseHtml(html))].find(
		(node) => node.name === "main",
	);
	assert.ok(main, card.id);
	const article = [...listMarkupNodes(main)].find(
		(node) =>
			node.name === "article" && node.attributes.id === buildDomId(card.id),
	);
	assert.ok(article, card.id);
	return article;
};

const cardFields = (html, card) => {
	return new Set(
		[...listMarkupNodes(cardArticle(html, card))]
			.flatMap((node) => [
				node.attributes?.["data-field"],
				node.attributes?.["data-link-address-field"],
			])
			.filter(Boolean),
	);
};

const elements = (markup) => [...listMarkupNodes(parseHtml(markup))];

const hasClass = (node, name) =>
	node?.attributes?.class?.split(" ").includes(name);

const byId = (nodes, id) => nodes.find((node) => node.attributes?.id === id);

const links = (node) =>
	[...listMarkupNodes(node)].filter((child) => child.name === "a");

const isSafe = (link) =>
	link.attributes.target === "_blank" &&
	(link.attributes.rel ?? "").split(" ").includes("noopener");

const nameOf = (node) => readTextContent(node).trim();

export {
	DIST,
	built,
	texts,
	excuse,
	cardArticle,
	cardFields,
	elements,
	hasClass,
	byId,
	links,
	isSafe,
	nameOf,
};
