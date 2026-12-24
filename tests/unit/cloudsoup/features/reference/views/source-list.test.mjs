// The list at the foot of a card names each page it stands on once, by its full address.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findAddressPathProblem } from "../../../../../../scripts/check/texts/resolve-address-path.mjs";
import { buildSourceListView } from "../../../../../../src/cloudsoup/features/reference/views/source-list.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
	formatCollapsedText,
} from "../../../../../../src/shared/build/html.mjs";
import { markupInputs } from "../../../../../fixtures/cloudsoup/reference-presentation.mjs";

const GUIDE = "https://docs.aws.amazon.com/example/latest/guide/guide.html";

const { renderSourceList } = buildSourceListView(markupInputs);

const sourceList = (addresses, cardId, { pricing, costId } = {}) =>
	renderSourceList(
		markupInputs.buildSourceList(addresses, pricing, costId),
		cardId,
	);

const LIMITS = "https://docs.aws.amazon.com/example/latest/guide/limits.html";

const PRICING = "https://docs.aws.amazon.com/example/latest/guide/pricing.html";

const OWNER = "made-up-service";

const entriesOf = (markup) =>
	[...listMarkupNodes(parseHtml(markup))].filter((node) => node.name === "li");

const linkOf = (entry) =>
	[...listMarkupNodes(entry)].find((node) => node.name === "a");

it("gives the single pricing row the supplied Cost tab destination", () => {
	const id = "made-up-service--cost";
	const rows = entriesOf(
		sourceList([GUIDE, PRICING], OWNER, {
			pricing: { text: PRICING, ref: "service.pricing_page" },
			costId: id,
		}),
	);
	const priced = rows.filter(
		(entry) => linkOf(entry).attributes.href === PRICING,
	);
	assert.equal(priced.length, 1);
	assert.equal(priced[0].attributes.id, id);
	assert.equal(priced[0].attributes["data-kind"], "cost");
});

describe("sourceList", () => {
	it("lists the pages in the order the card first stands on them, each once", () => {
		const entries = entriesOf(
			sourceList(
				[
					PRICING,
					GUIDE,
					PRICING,
					`${LIMITS}#quotas`,
					GUIDE,
					`${LIMITS}#request-limits`,
				],
				OWNER,
			),
		);
		assert.deepEqual(
			entries.map((entry) => linkOf(entry).attributes.href),
			[PRICING, GUIDE, LIMITS],
		);
	});

	it("numbers each full address and opens its full page in a new tab", () => {
		const markup = sourceList([GUIDE, `${LIMITS}#quotas`], OWNER);
		const entries = entriesOf(markup);
		assert.deepEqual(
			entries.map((entry) => readTextContent(linkOf(entry)).trim()),
			[GUIDE, LIMITS],
		);
		assert.ok(
			entries.every(
				(entry) =>
					linkOf(entry).attributes.target === "_blank" &&
					linkOf(entry).attributes.rel.includes("noopener"),
			),
		);
		assert.equal(
			[...listMarkupNodes(parseHtml(markup))].some(
				(node) => node.name === "ol",
			),
			true,
		);
		assert.ok(!markup.includes('href="#'));
	});

	it("uses the family source address with path breaks and a terminal sibling glyph", () => {
		const [entry] = entriesOf(sourceList([GUIDE], OWNER));
		const [address, glyph] = linkOf(entry).children;
		assert.equal(readTextContent(address), GUIDE);
		assert.ok(address.children.some((node) => node.name === "wbr"));
		assert.equal(glyph.name, "svg");
	});

	it("distinguishes sources with identical filenames by their full addresses", () => {
		const fromFirstGuide =
			"https://docs.aws.amazon.com/example/latest/guide/welcome.html";
		const fromSecondGuide =
			"https://docs.aws.amazon.com/example/latest/reference/welcome.html";
		const links = entriesOf(
			sourceList([fromFirstGuide, fromSecondGuide, GUIDE], OWNER),
		).map(linkOf);
		assert.deepEqual(
			links.map((link) => readTextContent(link).trim()),
			[fromFirstGuide, fromSecondGuide, GUIDE],
		);
		assert.deepEqual(
			links.map((link) => link.attributes.href),
			[fromFirstGuide, fromSecondGuide, GUIDE],
		);
		for (const link of links)
			assert.equal(
				findAddressPathProblem(
					link,
					formatCollapsedText(readTextContent(link)),
				),
				null,
			);
	});

	it("marks each link as showing the path of its own address, which the checks hold to its href", () => {
		const entries = entriesOf(sourceList([GUIDE, `${LIMITS}#quotas`], OWNER));
		assert.equal(entries.length, 2);
		for (const entry of entries) {
			const link = linkOf(entry);
			assert.equal(link.attributes.class, "source-list-link");
			assert.ok("data-address-path" in link.attributes, link.attributes.href);
			assert.equal(
				findAddressPathProblem(
					link,
					formatCollapsedText(readTextContent(link)),
				),
				null,
				link.attributes.href,
			);
		}
	});

	it("is the section named by the owner's id, headed by the word for AWS sources", () => {
		const [section] = [
			...listMarkupNodes(parseHtml(sourceList([GUIDE], OWNER))),
		].filter((node) => node.name === "section");
		assert.equal(section.attributes.id, `${OWNER}--sources`);
		assert.equal(
			readTextContent(
				[...listMarkupNodes(section)].find((node) => node.name === "h2"),
			).trim(),
			"AWS sources",
		);
	});

	it("draws nothing for a card that records no page", () => {
		assert.equal(sourceList([], OWNER), "");
	});
});

it("a card with two documentation pages and no pricing page has exactly two ordinary rows", () => {
	const rows = entriesOf(
		sourceList([GUIDE, LIMITS], OWNER, {
			pricing: null,
			costId: "unused-cost",
		}),
	);
	assert.deepEqual(
		rows.map((entry) => [
			entry.attributes["data-kind"],
			readTextContent(linkOf(entry)),
			linkOf(entry).attributes.href,
		]),
		[
			[undefined, GUIDE, GUIDE],
			[undefined, LIMITS, LIMITS],
		],
	);
});
