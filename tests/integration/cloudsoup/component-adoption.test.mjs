// Match the family windows, names and checked source links to the built reference and its records.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	areas as AREAS,
	bundledAssets as ASSETS,
} from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { buildCardPagePath as cardPage } from "../../../src/cloudsoup/build/paths.mjs";
import { buildDomId } from "../../../src/shared/addresses/addresses.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes as readNodes,
} from "../../../src/shared/build/html.mjs";
import { buildSearchPayload as searchIndex } from "../../../src/cloudsoup/build/content/search-index.mjs";
import { built, cardArticle } from "../../support/cloudsoup/page-records.mjs";
import { compareAsText } from "../../support/compare-as-text.mjs";

const checkCounts = ({ section, stepState, repeated }) => {
	const counts = new Map();
	for (const claim of readNodes(section)) {
		if (!hasClass(claim, "claim")) continue;
		let owner = claim.parent;
		while (owner.name !== "section") owner = owner.parent;
		if (owner !== section) continue;
		const text = nameOf(claim);
		stepState.claimsExamined++;
		counts.set(text, (counts.get(text) ?? 0) + 1);
	}
	for (const [text, count] of counts)
		if (count > 1) repeated.push([section.attributes.id, text, count]);
};

const checkChildren = ({ region, card }) => {
	const children =
		region.children?.filter((node) => node.type === "element") ?? [];
	for (const [index, paragraph] of children.entries()) {
		const next = children[index + 1];
		if (paragraph.name !== "p" || next?.name !== "p" || !nameOf(paragraph))
			continue;
		assert.notEqual(
			nameOf(next),
			nameOf(paragraph),
			`${card.id}: ${nameOf(paragraph)}`,
		);
	}
};

const checkNodes = ({ path, bundledCopyrights }) => {
	const nodes = elements(built(path));
	const body = nodes.find((node) => node.name === "body");
	const barSiblings = [];
	const credits = [];
	for (const node of readNodes(body)) {
		if (
			node.type === "text" &&
			!["script", "style"].includes(node.parent.name)
		) {
			if (rawAddress.test(node.text)) {
				assert.ok(
					node.parent.attributes["data-field"]?.endsWith(".credit"),
					`${path}: ${node.text}`,
				);
				credits.push(node.text.trim());
			}
		}
		if (node.name !== "a") continue;
		const target = new URL(
			node.attributes.href,
			`https://test.invalid/${path}`,
		);
		if (
			target.origin === "https://test.invalid" &&
			CLOUDSOUP_PATTERN.test(target.pathname)
		)
			continue;
		if (!HTTPS_PATTERN.test(target.protocol)) continue;
		const product =
			target.origin === "https://test.invalid" &&
			INDEX_PATTERN.exec(target.pathname)?.[1];
		const productSibling =
			siblings.includes(product) &&
			hasClass(node, "fam-item") &&
			!target.search &&
			!target.hash;
		if (productSibling) barSiblings.push(product);
		else assert.ok(isSafe(node), `${path}: ${node.attributes.href}`);
	}
	assert.deepEqual(barSiblings.sort(compareAsText), siblings, path);
	assert.deepEqual(credits.sort(compareAsText), bundledCopyrights, path);
};

const checkNodes2 = ({ area, card, repeated, stepState }) => {
	const nodes = [
		...readNodes(cardArticle(built(cardPage(area.id, card.id)), card)),
	];
	for (const section of nodes.filter((node) => node.name === "section")) {
		checkCounts({ section, stepState, repeated });
	}
	for (const region of nodes) {
		checkChildren({ region, card });
	}
};

const HTTPS_DOCS_AWS_AMAZON_PATTERN =
	/^https:\/\/(?:docs\.)?aws\.amazon\.com\//;
const NAME_PATTERN = /\.name$/;
const CLOUDSUNSET_INDEX_PATTERN = /cloudsunset\/index\.html#/;
const CLOUDSOUP_PATTERN = /^\/cloudsoup(?:\/|$)/;
const HTTPS_PATTERN = /^https?:$/;
const INDEX_PATTERN = /^\/([^/]+)\/index\.html$/;
const DEFINITION_PICTURE_PURPOSE_TYPE_PATTERN =
	/^(Definition|Picture|Purpose|Type tables|Cost)$/i;
const STORAGE_CLASSES_PATTERN = /Storage classes/;
const AMAZON_QLDB_NEW_TAB_PATTERN = /Amazon QLDB.*new tab/i;

const storage = AREAS.find((area) => area.id === "storage");
const s3 = storage.services.find((card) => card.id === "amazon-s3");
const elements = (markup) => [...readNodes(parseHtml(markup))];
const hasClass = (node, name) =>
	node?.attributes?.class?.split(" ").includes(name);
const byId = (nodes, id) => nodes.find((node) => node.attributes?.id === id);
const links = (node) =>
	[...readNodes(node)].filter((child) => child.name === "a");
const isSafe = (link) =>
	link.attributes.target === "_blank" &&
	(link.attributes.rel ?? "").split(" ").includes("noopener");
const nameOf = (node) => readTextContent(node).trim();
const pageOf = (address) => address.split("#")[0];
// An evidence address can come from a claim or a comparison cell, including its additional quotations.
function checkedAddresses(record) {
	if (!record || typeof record !== "object") return [];
	return Object.entries(record).flatMap(([key, value]) =>
		key === "href" ? [value] : checkedAddresses(value),
	);
}

// The group of a card, where its table names the card as a row.
const comparisonOf = (area, card) =>
	area.groups.find(
		(group) =>
			group.id === card.group &&
			group.table?.rows.some((row) => row.type === card.id),
	)?.table;

const siblings = ["cloudballoon", "cloudforest", "cloudsunset"];
const rawAddress = /(?:https?:\/\/|\bgithub\.com\/)[^\s<]+/i;

it("keeps source marks out of every service card heading", () => {
	for (const area of AREAS)
		for (const card of area.services) {
			const article = cardArticle(built(cardPage(area.id, card.id)), card);
			assert.deepEqual(
				links(article).filter((link) => hasClass(link, "section-source")),
				[],
				card.id,
			);
		}
});

it("gives no two source links of one card the same accessible name, the retirement notes' links included", (t) => {
	let linksRead = 0;
	for (const area of AREAS)
		for (const card of area.services) {
			const names = links(cardArticle(built(cardPage(area.id, card.id)), card))
				.filter((link) =>
					["source-link", "source-list-link", "web-search-mark"].some(
						(className) => hasClass(link, className),
					),
				)
				.map((link) => link.attributes["aria-label"]);
			assert.ok(names.every(Boolean), card.id);
			linksRead += names.length;
			assert.deepEqual(
				names.filter((name, index) => names.indexOf(name) !== index),
				[],
				card.id,
			);
		}
	assert.ok(linksRead > 0);
	t.diagnostic(`${linksRead} source links read, none repeated within a card`);
});

it("lists the evidence and the pricing page once per card, with the full address visible", (t) => {
	let cards = 0,
		pages = 0;
	for (const area of AREAS)
		for (const card of area.services) {
			cards++;
			const article = cardArticle(built(cardPage(area.id, card.id)), card);
			const nodes = [...readNodes(article)];
			const lists = nodes.filter((node) => hasClass(node, "source-list"));
			assert.equal(lists.length, 1, card.id);
			const [list] = lists;
			assert.equal(list.attributes.id, buildDomId(card.id, "sources"), card.id);
			const expected = new Set(
				[
					...checkedAddresses([
						card.definitions,
						card.pictures,
						Object.values(card.panels)
							.flat()
							.filter((section) => section.form !== "else"),
						card.numbers,
						comparisonOf(area, card),
					]),
					...(card.pricingPage ? [card.pricingPage.text] : []),
				].map(pageOf),
			);
			const entries = links(list);
			assert.equal(entries.length, expected.size, card.id);
			assert.deepEqual(
				new Set(entries.map((link) => pageOf(link.attributes.href))),
				expected,
				card.id,
			);
			assert.deepEqual(
				entries.map((link) => link.parent.name),
				entries.map(() => "li"),
				card.id,
			);
			for (const link of entries) {
				pages++;
				assert.ok(hasClass(link, "source-list-link"), card.id);
				assert.ok(!hasClass(link, "source-link"), card.id);
				assert.ok(isSafe(link), card.id);
				assert.ok(!link.attributes.href.startsWith("#"), card.id);
				const shown = [...readNodes(link)]
					.filter(
						(node) =>
							node.type === "text" &&
							![...parents(node)].some(
								(parent) =>
									hasClass(parent, "visually-hidden") ||
									hasClass(parent, "out"),
							),
					)
					.map((node) => node.text)
					.join("")
					.trim();
				assert.equal(shown, link.attributes.href, card.id);
			}
			assert.equal(
				list.children.filter((node) => node.name === "ol").length,
				1,
				card.id,
			);
			// the first page the card stands on is the page of its definition, which its head offers first
			assert.equal(
				pageOf(entries[0].attributes.href),
				pageOf(checkedAddresses(card.definitions)[0]),
				card.id,
			);
		}
	assert.ok(cards > 0 && pages > cards);
	t.diagnostic(`${cards} cards, ${pages} pages listed`);
});

it("reserves run-in labels for actual defaults and prints the checked day once per region", () => {
	let defaults = 0;
	for (const area of AREAS)
		for (const card of area.services) {
			const article = cardArticle(built(cardPage(area.id, card.id)), card);
			const nodes = [...readNodes(article)];
			const labels = nodes.filter((node) => hasClass(node, "label"));
			for (const label of labels)
				assert.equal(
					label.attributes["data-label"],
					"panel.default",
					`${card.id}: ${nameOf(label)}`,
				);
			defaults += labels.length;
			assert.equal(
				nodes.filter((node) => hasClass(node, "checked-on")).length,
				card.checkedOn ? 1 : 0,
				card.id,
			);
		}
	assert.ok(defaults > 0);
});

it("says no claim twice inside one section and no paragraph twice in a row", () => {
	const repeated = [];
	let claimsExamined = 0;
	for (const area of AREAS)
		for (const card of area.services) {
			checkNodes2({
				area,
				card,
				repeated,
				stepState: {
					get claimsExamined() {
						return claimsExamined;
					},
					set claimsExamined(value) {
						claimsExamined = value;
					},
				},
			});
		}
	assert.ok(claimsExamined > 0);
	assert.deepEqual(repeated, []);
});

it("limits raw addresses to the verbatim font credits and reconciles each actual bar exception", () => {
	const bundledCopyrights = ASSETS.filter((asset) =>
		rawAddress.test(asset.credit?.text ?? ""),
	)
		.map((asset) => asset.credit.text)
		.sort();
	const paths = [
		"cloudsoup/index.html",
		...AREAS.flatMap((area) => [
			`cloudsoup/${area.id}/index.html`,
			...area.services.map((card) => cardPage(area.id, card.id)),
		]),
	];
	for (const path of paths) {
		checkNodes({ path, bundledCopyrights });
	}
});

it("preserves About heading fragments and the copyright recorded for each asset", () => {
	const nodes = elements(built("cloudsoup/index.html"));
	const about = byId(nodes, "about");
	const headings = new Map([
		["about-h", "h2"],
		["ab-what", "h3"],
		["ab-facts", "h3"],
		["ab-privacy", "h3"],
		["ab-unofficial", "h3"],
		["ab-licences", "h3"],
		["ab-maker", "h3"],
	]);
	const inside = [...readNodes(about)];
	for (const [id, tag] of headings) {
		const target = byId(inside, id);
		assert.ok(target && [target.name, target.parent.name].includes(tag), id);
	}
	for (const asset of ASSETS) {
		const credit = asset.credit?.text;
		if (!credit) continue;
		assert.ok(
			inside.some(
				(node) =>
					node.attributes?.["data-field"] === asset.credit.ref &&
					nameOf(node) === credit,
			),
			asset.id,
		);
	}
});

it("omits run-in field names and keeps the storage-classes mention in Limits", () => {
	const nodes = [
		...readNodes(cardArticle(built(cardPage(storage.id, s3.id)), s3)),
	];
	for (const node of nodes.filter((targetNode) =>
		hasClass(targetNode, "label"),
	)) {
		assert.doesNotMatch(nameOf(node), DEFINITION_PICTURE_PURPOSE_TYPE_PATTERN);
	}
	const limits = byId(nodes, "amazon-s3--limits");
	assert.match(nameOf(limits), STORAGE_CLASSES_PATTERN);
	assert.ok(
		!links(limits).some(
			(link) => link.attributes.href === "#amazon-s3--storage-classes",
		),
	);
});

it("keeps the FSx comparison rows with their details and no mark beside a row name", () => {
	const fsx = AREAS.flatMap((area) => area.services).find(
		(card) => card.id === "amazon-fsx",
	);
	const article = cardArticle(built(cardPage(storage.id, fsx.id)), fsx);
	const record = Object.values(fsx.panels)
		.flat()
		.find((item) => item.id === "file-system-types");
	const nodes = [...readNodes(article)];
	const section = byId(nodes, buildDomId(fsx.id, record.id));
	assert.deepEqual(
		[...readNodes(section)].filter((node) => hasClass(node, "section-source")),
		[],
	);
	for (const item of record.items) {
		const row = byId([...readNodes(section)], buildDomId(item.id));
		assert.equal(row?.name, "tr", item.id);
		assert.ok(
			[...readNodes(row.children.find((node) => node.name === "th"))].some(
				(node) => hasClass(node, "type-definition"),
			),
			item.id,
		);
	}
});

it("keeps both named chips with the no-card result’s sentence", () => {
	const result = searchIndex().uncovered.find((row) =>
		row.name.includes("qldb"),
	);
	assert.ok(result);
	const paragraph = elements(result.html).find((node) => node.name === "p");
	const chips = links(paragraph);
	assert.deepEqual(chips.map(nameOf), ["AWS page", "Cloud Sunset"]);
	assert.ok(
		chips.every((chip) => hasClass(chip, "source-link") && isSafe(chip)),
	);
	for (const chip of chips) {
		assert.match(chip.attributes["aria-label"], AMAZON_QLDB_NEW_TAB_PATTERN);
		assert.match(chip.attributes["data-field-aria"], NAME_PATTERN);
	}
	assert.deepEqual(
		chips.map((chip) =>
			JSON.parse(chip.children[0].attributes["data-label-fill"]),
		),
		[
			{ provider: { label: "source.aws" } },
			{
				cloud: { label: "masthead.cloud" },
				sunset: { label: "bar.products.cloudsunset" },
			},
		],
	);
	assert.match(chips[1].attributes.href, CLOUDSUNSET_INDEX_PATTERN);
});

it("opens retirement evidence and the corresponding Sunset entry from named chips", () => {
	for (const area of AREAS)
		for (const card of area.services.filter(
			(targetCard) => targetCard.notes.length || targetCard.partNotes.length,
		)) {
			const nodes = [
				...readNodes(cardArticle(built(cardPage(area.id, card.id)), card)),
			];
			for (const note of [...card.notes, ...card.partNotes]) {
				if (!note.entry) continue;
				const link = nodes.find(
					(node) => node.name === "a" && node.attributes.href === note.entry,
				);
				assert.ok(hasClass(link, "source-link") && isSafe(link), card.id);
				const entries = new Set(
					[...card.notes, ...card.partNotes]
						.map((candidate) => candidate.entry)
						.filter(Boolean),
				);
				assert.equal(
					nameOf(link),
					!card.partNotes.includes(note) && entries.size > 1
						? note.name.text
						: "Cloud Sunset",
					card.id,
				);
			}
		}
});

it("ships one readable About with its six sections and named AWS credits", () => {
	const nodes = elements(built("cloudsoup/index.html"));
	const about = byId(nodes, "about");
	assert.equal(about.name, "dialog");
	assert.ok(Object.hasOwn(about.attributes, "open"));
	assert.ok(hasClass(about, "dialog-sheet-reading"));
	assert.deepEqual(
		[...readNodes(about)]
			.filter((node) => node.name === "section")
			.map((node) => node.attributes["data-part"]),
		["what", "facts", "privacy", "unofficial", "licences", "maker"],
	);
	const aws = links(about).filter((link) =>
		HTTPS_DOCS_AWS_AMAZON_PATTERN.test(link.attributes.href),
	);
	assert.ok(aws.length >= 6);
	assert.ok(aws.every((link) => hasClass(link, "source-link") && isSafe(link)));
});

function* parents(node) {
	for (let parent = node.parent; parent; parent = parent.parent) yield parent;
}
