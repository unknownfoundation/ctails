import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderNamedSourceLink,
	renderSourceLinks as renderPreparedSourceLinks,
} from "../../../../src/shared/sources/source-links.mjs";
import { buildAnswerSourceLinks } from "../../../../src/shared/sources/source-policy.mjs";
import { renderWebSearch } from "../../../../src/shared/sources/render-web-search.mjs";
import {
	formatHtmlText,
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";
import { readFamilyWord } from "../../../support/shared/read-family-words.mjs";

const renderSourceLinks = (options) =>
	renderPreparedSourceLinks({
		...options,
		sources: buildAnswerSourceLinks(options),
	});

const NOOPENER_PATTERN = /\bnoopener\b/;

const OPENS_NEW_TAB_PATTERN = /\(opens a new tab\)$/;

const STORAGE_GUIDE_OPENS_NEW_PATTERN = /Storage guide.*opens a new tab/;

const CLASS_SOURCE_LINKS_PATTERN = /class="source-links"/;

const aws = {
	address: "https://docs.aws.amazon.com/service/guide?x=1&y=2",
	name: "Storage guide",
};

const card = {
	address: "../cloudsoup/storage/index.html#storage",
	name: "Storage & files",
};

const guide = {
	address: "https://aws.amazon.com/guide",
	name: "Move your files",
};

const word = readFamilyWord;

const links = { word, escape: formatHtmlText };

it("two correct services keep their own card labels and share one AWS destination", () => {
	const block = {
		name: "Block storage",
		address: "../cloudsoup/storage/index.html#block",
	};
	const anchors = listElements(
		renderSourceLinks({
			...links,
			cards: [card, block],
			awsPage: { ...aws, address: `${aws.address}#description` },
			migrationGuide: { ...guide, address: `${aws.address}#another-section` },
		}),
		"a",
	);

	assert.deepEqual(anchors.map(readTextContent), [
		"Storage & files",
		"Block storage",
		"AWS page",
	]);
	assert.deepEqual(
		anchors.map((anchor) => anchor.attributes.href),
		[card.address, block.address, aws.address],
	);
	assert.deepEqual(
		anchors.map((anchor) => [anchor.attributes.target, anchor.attributes.rel]),
		[
			["_blank", "noopener noreferrer"],
			["_blank", "noopener noreferrer"],
			["_blank", "noopener noreferrer"],
		],
	);
});

it("the web search uses the same isolated new tab policy as citations", () => {
	const html = renderWebSearch({
		link: {
			type: "section",
			href: "https://example.test/?q=storage",
			label: "Search the web",
			visible: "Search the web",
		},
		escape: formatHtmlText,
	});
	const [anchor] = listElements(html, "a");
	assert.equal(anchor.attributes.target, "_blank");
	assert.equal(anchor.attributes.rel, "noopener noreferrer");
});

it("preserves source field coordinates and applies compact styling only to a row with search", () => {
	const cards = [{ ...card, ref: "services#storage" }];
	const search = '<a class="source-link">Search the web</a>';
	const frame = { ...links, cards, namedCards: true, compact: true };
	const citationOnly = renderSourceLinks(frame);
	const withSearch = renderSourceLinks({ ...frame, webSearch: search });

	assert.equal(
		listElements(citationOnly, "div")[0].attributes.class,
		"source-links",
	);
	assert.equal(
		listElements(citationOnly, "span")[0].attributes["data-field"],
		"services#storage",
	);
	assert.equal(
		listElements(withSearch, "div")[0].attributes.class,
		"source-links source-links-compact",
	);
	assert.deepEqual(listElements(withSearch, "a").map(readTextContent), [
		"Storage & files",
		"Search the web",
	]);
	assert.equal(
		listElements(
			renderSourceLinks({ ...frame, compact: false, webSearch: search }),
			"div",
		)[0].attributes.class,
		"source-links",
	);
});

it("offers one AWS destination when its evidence links name different sections of the same page", () => {
	const anchors = listElements(
		renderSourceLinks({
			...links,
			cards: [card],
			awsPage: { ...aws, address: `${aws.address}#description` },
			migrationGuide: { ...guide, address: `${aws.address}#migration` },
		}),
		"a",
	);
	assert.deepEqual(
		anchors.map((anchor) => anchor.attributes.href),
		[card.address, aws.address],
	);
	assert.deepEqual(anchors.map(readTextContent), ["Cloud Soup", "AWS page"]);
});

it("draws the documentation, announcement and guide as distinct named chips after the reference", () => {
	const announcement = {
		address: "https://aws.amazon.com/blogs/storage/changes/",
		name: "Storage changes",
		standsOn: "announcement",
	};
	const anchors = listElements(
		renderSourceLinks({
			...links,
			cards: [card],
			awsPage: aws,
			announcement,
			migrationGuide: guide,
		}),
		"a",
	);
	assert.deepEqual(anchors.map(readTextContent), [
		"Cloud Soup",
		"AWS page",
		"AWS announcement",
		"Migration guide",
	]);
	assert.deepEqual(
		anchors.map((anchor) => anchor.attributes.href),
		[card.address, aws.address, announcement.address, guide.address],
	);
	assert.equal(anchors[2].attributes["data-stands-on"], "announcement");
});

it("draws one reference chip, then AWS, then an optional migration guide", () => {
	const html = renderSourceLinks({
		...links,
		cards: [card],
		awsPage: aws,
		migrationGuide: guide,
	});
	assert.match(html, CLASS_SOURCE_LINKS_PATTERN);
	const anchors = listElements(html, "a");
	assert.deepEqual(anchors.map(readTextContent), [
		"Cloud Soup",
		"AWS page",
		"Migration guide",
	]);
	assert.deepEqual(
		anchors.map((anchor) => anchor.attributes.href),
		[card.address, aws.address, guide.address],
	);
	for (const [index, anchor] of anchors.entries()) {
		assert.equal(anchor.attributes.target, "_blank");
		assert.match(anchor.attributes.rel, NOOPENER_PATTERN);
		assert.match(anchor.attributes["aria-label"], OPENS_NEW_TAB_PATTERN);
		assert.ok(
			anchor.attributes["aria-label"].includes([card, aws, guide][index].name),
		);
	}
	assert.equal(listElements(html, "svg").length, 3);
	assert.deepEqual(
		JSON.parse(listElements(html, "span")[0].attributes["data-label-fill"]),
		{
			cloud: { label: "masthead.cloud" },
			soup: { label: "bar.products.cloudsoup" },
		},
	);
	assert.deepEqual(
		JSON.parse(listElements(html, "span")[1].attributes["data-label-fill"]),
		{
			provider: { label: "source.aws" },
		},
	);
});

it("keeps a fixed reference label when its optional card name is empty", () => {
	const empty = { ...card, name: "" };
	assert.deepEqual(
		listElements(renderSourceLinks({ ...links, cards: [empty] }), "a").map(
			readTextContent,
		),
		["Cloud Soup"],
	);
	const anchors = listElements(
		renderSourceLinks({ ...links, cards: [empty], awsPage: aws }),
		"a",
	);
	assert.deepEqual(anchors.map(readTextContent), ["Cloud Soup", "AWS page"]);
	assert.deepEqual(
		anchors.map((anchor) => anchor.attributes.href),
		[card.address, "https://docs.aws.amazon.com/service/guide?x=1&y=2"],
	);
});

it("draws a credit citation with the same named source chip inside its paragraph", () => {
	const chip = renderNamedSourceLink({
		...links,
		address: aws.address,
		source: { ...aws, label: "about.parts.facts.title" },
	});
	const [anchor] = listElements(`<p>${chip}</p>`, "a");
	assert.equal(anchor.parent.name, "p");
	assert.equal(anchor.attributes.class, "source-link");
	assert.match(
		anchor.attributes["aria-label"],
		STORAGE_GUIDE_OPENS_NEW_PATTERN,
	);
	assert.equal(
		listElements(chip, "span")[0].attributes["data-label"],
		"about.parts.facts.title",
	);
});

it("retains an announcement’s source provenance on the AWS chip", () => {
	const announcement = { ...aws, standsOn: "announcement" };
	const [anchor] = listElements(
		renderSourceLinks({ ...links, awsPage: announcement }),
		"a",
	);
	assert.equal(anchor.attributes["data-stands-on"], "announcement");
});

it("names each card in a two-service answer and keeps a standalone AWS citation optional", () => {
	const second = {
		address: "../cloudsoup/storage/backup/index.html",
		name: "Backup <v2>",
	};
	assert.deepEqual(
		listElements(
			renderSourceLinks({ ...links, cards: [card, second] }),
			"a",
		).map(readTextContent),
		[card.name, second.name],
	);
	assert.equal(renderSourceLinks(links), "");
});
