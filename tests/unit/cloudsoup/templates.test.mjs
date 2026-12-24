// Made cards exercise optional fields without relying on which cards contain them.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	areaById,
	cardById as byId,
	uncoveredEntries as UNCOVERED,
} from "../../../src/cloudsoup/pages/read-reference.mjs";
import { buildSearchIndex as searchIndex } from "../../../src/cloudsoup/pages/search-index.mjs";
import { matchSearchResults as searchResults } from "../../../src/cloudsoup/engine/search-results.mjs";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { renderServiceCard as service } from "../../../src/cloudsoup/features/reference/views/service-card.mjs";

import { renderServiceIcon as icon } from "../../../src/cloudsoup/features/reference/views/service-icon.mjs";

import {
	renderBriefArea as briefArea,
	renderEmptyArea as emptyArea,
} from "../../../src/cloudsoup/features/reference/views/brief-and-empty-areas.mjs";

const EBS = byId.get("amazon-ebs");
const STORAGE = areaById.get("storage");
const AT = "cloudsoup/storage/amazon-ebs/index.html";
const text = (value, ref) => ({ text: value, ref });

const announced = { day: "2026-06-30", ref: "made#retirement.announced" };
const closedToNew = { day: "2026-07-30", ref: "made#retirement.closed_to_new" };
const ends = { day: "2026-12-31", ref: "made#retirement.ends" };
const retirement = {
	...byId.get("amazon-s3").partNotes[0],
	name: text("An example part", "made#part.name"),
	summary: text("A closing part", "made#part.summary"),
};

function retirementNotes(days) {
	const note = {
		...retirement,
		announced: null,
		closedToNew: null,
		ends: null,
		...days,
	};
	const html = service(
		{ ...EBS, notes: [note], partNotes: [note] },
		STORAGE,
		AT,
	);
	return [...listMarkupNodes(parse(html))].filter((node) =>
		node.attributes?.class?.split(" ").includes("retire"),
	);
}

describe("no-card search results", () => {
	const SNOWCONE = UNCOVERED.find((entry) => entry.id === "snowcone");
	const made = (overrides) =>
		searchIndex([], [{ ...SNOWCONE, name: "Made entry", ...overrides }])
			.uncovered[0];
	const linksOf = (row) =>
		[...listMarkupNodes(parse(row.html))].filter((node) => node.name === "a");

	it("SM.01 keeps the matching retirement when a card matches the same query", () => {
		const card = {
			names: "workflow service",
			definition: "data pipeline orchestration",
		};
		const retirement = { name: "retired data pipeline" };
		const area = {
			id: "analytics",
			cards: [card, { names: "unrelated", definition: "" }],
		};
		const results = searchResults(
			{ areas: [area], uncovered: [retirement, { name: "unrelated" }] },
			"",
			"data pipeline",
		);
		assert.deepEqual(results, {
			groups: [{ area, hits: [card] }],
			total: 1,
			uncovered: [retirement],
		});
	});

	it("SM.01 puts matching cards in the current area before matches in another area", () => {
		const earlier = {
			id: "analytics",
			cards: [{ names: "data pipeline", definition: "" }],
		};
		const current = {
			id: "storage",
			cards: [{ names: "object storage", definition: "data pipeline input" }],
		};
		const results = searchResults(
			{ areas: [earlier, current], uncovered: [] },
			current.id,
			"data pipeline",
		);
		assert.deepEqual(results.groups, [
			{ area: current, hits: current.cards },
			{ area: earlier, hits: earlier.cards },
		]);
		assert.equal(results.total, 2);
	});

	it("names the announcement of Snowcone as an announcement, beside its entry on Cloud Sunset", () => {
		const row = searchIndex().uncovered.find(
			(row) => row.name === SNOWCONE.name.toLowerCase(),
		);
		assert.deepEqual(linksOf(row).map(readTextContent), [
			"AWS announcement",
			"Cloud Sunset",
		]);
		assert.equal(linksOf(row)[0].attributes.href, SNOWCONE.announcement);
	});

	it("names the page an entry stands on by its role, and omits the AWS link without a source", () => {
		for (const [fields, expected] of [
			[
				{
					page: "https://made.test/page",
					page_role: "documentation",
					listed_on: "https://made.test/list",
					announcement: "https://made.test/news",
				},
				["AWS page", "https://made.test/page"],
			],
			[
				{
					page: "https://made.test/page",
					page_role: "lifecycle-list",
					listed_on: null,
					announcement: null,
				},
				["AWS lifecycle list", "https://made.test/page"],
			],
			[
				{
					page: null,
					page_role: null,
					listed_on: "https://made.test/list",
					announcement: "https://made.test/news",
				},
				["AWS lifecycle list", "https://made.test/list"],
			],
			[
				{
					page: null,
					page_role: null,
					listed_on: null,
					announcement: "https://made.test/news",
				},
				["AWS announcement", "https://made.test/news"],
			],
			[
				{ page: null, page_role: null, listed_on: null, announcement: null },
				null,
			],
		]) {
			const links = linksOf(made(fields));
			assert.deepEqual(
				links
					.filter((link) =>
						link.attributes.href.startsWith("https://made.test/"),
					)
					.map((link) => [readTextContent(link), link.attributes.href]),
				expected ? [expected] : [],
			);
			assert.equal(
				links.filter((link) => readTextContent(link) === "Cloud Sunset").length,
				1,
			);
		}
	});

	it("refuses a page whose role no word names rather than calling it an AWS page", () => {
		assert.throws(
			() => made({ page: "https://made.test/page", page_role: "support" }),
			/role support/,
		);
	});

	it("SW.01 shows the family word exactly when AWS names no replacement", () => {
		const text = (row) => readTextContent(parse(row.html));
		const named = made({
			replacement_status: "named",
			replacement: "Made successor",
		});
		assert.match(text(named), /Move to Made successor/);
		const none = made({ replacement_status: "none-named", replacement: null });
		assert.match(text(none), /AWS names no replacement/);
		const noReplacement = [...listMarkupNodes(parse(none.html))].find(
			(node) => node.attributes?.["data-label"] === "row.noReplacement",
		);
		assert.equal(
			noReplacement && readTextContent(noReplacement),
			"AWS names no replacement",
		);
		assert.doesNotMatch(text(none), /Move to/);
		const unrecorded = made({
			replacement_status: "not-recorded",
			replacement: null,
		});
		assert.doesNotMatch(text(unrecorded), /Move to|replacement/);
		assert.throws(
			() => made({ replacement_status: "made-up" }),
			/replacement status made-up/,
		);
		assert.throws(
			() => made({ replacement_status: "named", replacement: null }),
			/holds none/,
		);
	});

	it("leads a retiring service’s name to its entry on Cloud Sunset in a new tab, and never looks like a card’s result", () => {
		const index = searchIndex();
		const found = searchResults({ ...index, areas: [] }, "", "amazon qldb");
		assert.equal(found.uncovered.length, 1);
		const row = parse(found.uncovered[0].html);
		const sunset = [...listMarkupNodes(row)].find(
			(node) => node.name === "a" && readTextContent(node) === "Cloud Sunset",
		);
		assert.match(
			sunset.attributes.href,
			/^\.\.\/cloudsunset\/index\.html#qldb$/,
		);
		assert.equal(sunset.attributes.target, "_blank");
		assert.ok(readTextContent(row).includes("Amazon QLDB"));
		assert.ok(
			[...listMarkupNodes(row)].some(
				(node) => node.attributes?.["data-closed-value"] === "ended",
			),
		);
		assert.ok(
			![...listMarkupNodes(row)].some((node) =>
				node.attributes?.class?.split(" ").includes("ov-name"),
			),
		);
	});

	it("gives a live service’s name its card’s row, with no line for a name without a card", () => {
		const index = searchIndex();
		const found = searchResults(index, "", "amazon s3");
		assert.ok(found.total > 0);
		assert.deepEqual(found.uncovered, []);
		const [hit] = found.groups
			.flatMap((group) => group.hits)
			.filter((card) => card.names.includes("amazon s3"));
		assert.ok(
			[...listMarkupNodes(parse(hit.html))].some((node) =>
				node.attributes?.class?.split(" ").includes("ov-name"),
			),
		);
		assert.ok(!hit.html.includes("nocard"));
	});
});

describe("the Cloud Sunset links of a card’s retirement notes", () => {
	const partOf = (id, entry) => ({
		...retirement,
		id,
		entry,
		name: text("Part " + id, `made#part-${id}.name`),
	});
	const areaOf = (card) =>
		[...areaById.values()].find((area) =>
			area.services.some((candidate) => candidate.id === card.id),
		) ?? STORAGE;
	const linksOfCard = (card) =>
		[...listMarkupNodes(parse(service(card, areaOf(card), AT)))].filter(
			(node) =>
				node.name === "a" &&
				node.attributes.class?.split(" ").includes("source-link") &&
				node.parent?.attributes?.class?.split(" ").includes("is-part"),
		);
	const linksFor = (parts) =>
		linksOfCard({ ...EBS, notes: [], partNotes: parts });
	const namedDestinations = (links, names) => {
		assert.deepEqual(
			links.map(readTextContent),
			names.map(() => "Cloud Sunset"),
		);
		for (const [index, name] of names.entries())
			assert.ok(links[index].attributes["aria-label"].includes(name), name);
	};

	it("names the part where only one part retires", () => {
		const links = linksFor([partOf("one", "https://made.test/entry-one")]);
		namedDestinations(links, ["Part one"]);
	});

	it("is named by the part that retires, in the name the entry carries, where the notes lead to two entries", () => {
		const links = linksFor([
			partOf("one", "https://made.test/entry-one"),
			partOf("two", "https://made.test/entry-two"),
		]);
		namedDestinations(links, ["Part one", "Part two"]);
		assert.deepEqual(
			links.map((link) => link.attributes.href),
			["https://made.test/entry-one", "https://made.test/entry-two"],
		);
		assert.deepEqual(
			links.map((link) => link.attributes.target),
			["_blank", "_blank"],
		);
	});

	it("gives three entries three names, none of them twice", () => {
		const links = linksFor(
			["one", "two", "three"].map((id) =>
				partOf(id, "https://made.test/entry-" + id),
			),
		);
		const names = links.map((link) => link.attributes["aria-label"]);
		assert.equal(links.length, 3);
		assert.equal(new Set(names).size, 3);
		namedDestinations(links, ["Part one", "Part two", "Part three"]);
	});

	it("only links the part with a Sunset entry", () => {
		const links = linksFor([
			partOf("one", "https://made.test/entry-one"),
			partOf("two", null),
		]);
		namedDestinations(links, ["Part one"]);
	});

	it("names each link of Amazon S3, whose two parts retire, and of Amazon WorkSpaces, whose three do, by its part", () => {
		for (const [id, parts] of [
			["amazon-s3", 2],
			["amazon-workspaces", 3],
		]) {
			const card = byId.get(id);
			assert.equal(card.partNotes.length, parts, id);
			const links = linksOfCard(card);
			namedDestinations(
				links,
				card.partNotes.map((note) => note.name.text),
			);
		}
	});

	it("names the retired Timestream feature in its link", () => {
		const card = byId.get("amazon-timestream");
		assert.equal(card.partNotes.length, 1);
		namedDestinations(
			linksOfCard(card),
			card.partNotes.map((note) => note.name.text),
		);
	});
});

describe("brief area", () => {
	it("puts the checked definition in a collapsed row preview and keeps its disclosure target", () => {
		const area = { ...STORAGE, services: [byId.get("amazon-s3"), EBS] };
		const nodes = [
			...listMarkupNodes(
				parse(briefArea(area, "cloudsoup/storage/index.html")),
			),
		];
		const row = nodes.find((node) => node.attributes?.id === EBS.id);
		assert.ok(row);
		const elements = [...listMarkupNodes(row)];
		const preview = elements.find(
			(node) => node.attributes?.class === "row-line",
		);
		const toggle = elements.find((node) => node.name === "button");
		assert.equal(readTextContent(preview), EBS.definitions[0].claim.text);
		assert.equal(toggle.attributes["aria-expanded"], "false");
		assert.ok(
			elements.some(
				(node) => node.attributes?.id === toggle.attributes["aria-controls"],
			),
		);
	});
});

describe("service", () => {
	it("positions every initial in a long bowl", () => {
		const words = [..."ABCDE"].map((letter) => ({ word: letter, letter }));
		const html = service(
			{ ...EBS, unfold: { words, lead: "", tail: "" } },
			STORAGE,
			AT,
		);
		assert.equal(html.includes('x="undefined"'), false);
		assert.match(html, /<text x="\d+(?:\.\d+)?"[^>]*>D<\/text>/);
	});
	it("unfolds two supplied letters at their positions and marks the bowl source by word index", () => {
		const name = text("Signal for Storage", "made#services[0].name");
		const words = [
			{ word: "Signal", letter: null },
			{ word: "for", letter: null },
			{ word: "Storage", letter: "SG" },
		];
		const html = service(
			{ ...EBS, name, unfold: { words, lead: "", tail: "" } },
			STORAGE,
			AT,
		);
		assert.match(
			html,
			/<span class="dl">S<\/span><span class="dr">tora<\/span><span class="dl">g<\/span><span class="dr">e<\/span>/,
		);
		assert.match(
			html,
			/data-letter-index="0" data-field="made#services\[0\].expansion_words\[2\].letters"[^>]*>SG<\/text>/,
		);
	});

	it("prints the title without unfolding if the letters are out of order", () => {
		const name = text("Storage", "made#services[0].name");
		const words = [{ word: "Storage", letter: "GS" }];
		const html = service(
			{ ...EBS, name, unfold: { words, lead: "", tail: "" } },
			STORAGE,
			AT,
		);
		const heading = html.match(/<h1[^>]*>(.*?)<\/h1>/)[1];
		assert.match(heading, />Storage</);
		assert.doesNotMatch(heading, /class="d[lr]"/);
	});

	it("marks the check day with its field in a time element", () => {
		const html = service(
			{
				...EBS,
				checkedOn: {
					day: "2026-11-20",
					ref: "cloudsoup/areas/storage.json#services[id=amazon-ebs].checked_on",
				},
			},
			STORAGE,
			AT,
		);
		assert.match(
			html,
			/<p[^>]* class="checked-on"[^>]*>Based on AWS documentation of <time datetime="2026-11-20" data-field="cloudsoup\/areas\/storage.json#services\[id=amazon-ebs\].checked_on">20 Nov 2026<\/time><\/p>/,
		);
	});

	it("draws no line of the day where the data gives none", () => {
		assert.ok(
			!service({ ...EBS, checkedOn: null }, STORAGE, AT).includes(
				'class="checked-on"',
			),
		);
	});

	it("puts status and successor above the dates and the one Sunset link in a whole-service note", () => {
		const notes = retirementNotes({ announced, closedToNew });
		assert.equal(notes.length, 2);
		for (const note of notes.slice(0, 1)) {
			const lines = note.children.filter((node) => node.type === "element");
			const [summary, foot] = lines.slice(-2);
			const [dates, links] = foot.children.filter(
				(node) => node.type === "element",
			);
			assert.deepEqual(
				summary.children
					.filter((node) => node.type === "element")
					.map((node) => node.attributes.class),
				["st", "repl"],
			);
			assert.equal(dates.attributes.class, "retire-dates");
			const chips = links.children.filter((node) => node.name === "a");
			assert.deepEqual(
				chips.map((link) => link.attributes.target),
				["_blank"],
			);
			assert.equal(
				chips[0].attributes["aria-label"],
				"Cloud Sunset — An example part (opens a new tab)",
			);
			assert.equal(chips[0].attributes.href, retirement.entry);
		}
	});

	for (const [title, days, expected] of [
		[
			"both dates in order",
			{ announced, closedToNew },
			["Announced 30 Jun 2026 · closed to new customers from 30 Jul 2026"],
		],
		[
			"one date when the announcement and closure share a day",
			{ announced, closedToNew: announced },
			["Announced 30 Jun 2026"],
		],
		["only the announcement date", { announced }, ["Announced 30 Jun 2026"]],
		[
			"only the date closed to new customers",
			{ closedToNew },
			["closed to new customers from 30 Jul 2026"],
		],
		[
			"the end date when supplied",
			{ announced, closedToNew, ends },
			[
				"Announced 30 Jun 2026 · closed to new customers from 30 Jul 2026 · Ends 31 Dec 2026",
			],
		],
		["no date line without dates", {}, []],
	]) {
		it(`SW.03 shows ${title} in the whole-service note`, () => {
			const [serviceNote, partNote] = retirementNotes(days);
			const dates = (note) =>
				[...listMarkupNodes(note)]
					.filter((node) => node.attributes?.class === "retire-dates")
					.map(readTextContent);
			assert.deepEqual(dates(serviceNote), expected);
			assert.deepEqual(dates(partNote), []);
		});
	}
});

it("P214 uses a service’s own icon or its own initial", () => {
	const matched = {
		icon: "Arch_Made-Up_64.svg",
		name: text("Amazon Juniper", "made#juniper.name"),
	};
	const unmatched = { icon: null, name: text("AWS Wren", "made#wren.name") };
	const first = [...listMarkupNodes(parse(icon(matched, 32, AT)))];
	const second = [...listMarkupNodes(parse(icon(unmatched, 32, AT)))];
	assert.match(
		first.find((node) => node.name === "img").attributes.src,
		/\/Arch_Made-Up_64\.svg$/,
	);
	assert.equal(
		second.some((node) => node.name === "img"),
		false,
	);
	assert.equal(
		second.find((node) => node.attributes?.class === "well letter-tile")
			.attributes["data-initial-field"],
		"made#wren.name",
	);
	assert.equal(
		second.find((node) => node.name === "text").children[0].text,
		"W",
	);
});

it("names the supplied area on the empty shelf when it has no cards", () => {
	const markup = emptyArea({ ...STORAGE, groups: [], services: [] });
	const nodes = [...listMarkupNodes(parse(markup))];
	const message = nodes.find(
		(node) => node.attributes?.["data-label"] === "area.noCards",
	);
	assert.ok(message);
	assert.equal(readTextContent(message), "No card in Storage yet.");
	assert.ok(
		nodes.some(
			(node) =>
				node.name === "h2" && readTextContent(node) === STORAGE.name.text,
		),
	);
});
