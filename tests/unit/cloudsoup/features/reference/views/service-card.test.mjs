import { buildRetirementNotes } from "../../../../../../src/cloudsoup/features/reference/engine/retirement-notes.mjs";
import { buildNameExpansion } from "../../../../../../src/cloudsoup/features/reference/engine/name-expansion.mjs";
import { buildCardNumbers } from "../../../../../../src/cloudsoup/features/reference/engine/build-card-numbers.mjs";
import { buildCardHeading } from "../../../../../../src/cloudsoup/features/reference/engine/card-heading.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildServiceCard } from "../../../../../../src/cloudsoup/features/reference/views/service-card.mjs";
import { buildStatementLines } from "../../../../../../src/cloudsoup/features/reference/statement-presentation.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../../src/shared/build/html.mjs";
import {
	markupInputs,
	signs,
} from "../../../../../fixtures/cloudsoup/reference-presentation.mjs";

const DATA_LETTER_INDEX_FIELD_PATTERN =
	/data-letter-index="0" data-field="made#services\[0\].expansion_words\[2\].letters"[^>]*>SG<\/text>/;

const CLASS_CHECKED_BASED_AWS_PATTERN =
	/<p[^>]* class="checked-on"[^>]*>Based on AWS documentation of <time datetime="2026-11-20" data-field="cloudsoup\/areas\/storage.json#services\[id=amazon-ebs\].checked_on">20 Nov 2026<\/time><\/p>/;

const GB_PATTERN = /5 GB/;

const FIG_COND_PATTERN = /fig-cond/;

{
	const AT = "cloudsoup/storage/amazon-ebs/index.html";
	const STORAGE = { id: "storage", form: "full" };
	const group = { name: { text: "Storage", ref: "fixture.group.name" } };
	const name = { text: "Example Storage", ref: "fixture.service.name" };
	const EBS = {
		id: "amazon-ebs",
		group: "storage",
		name,
		shortName: name,
		notes: [],
		partNotes: [],
		definitions: [],
		pictures: [],
		numbers: [],
	};
	const article = {
		group,
		present: [],
		otherPanels: [],
		sources: [],
		useSections: [],
		cost: null,
	};
	const cardView = buildServiceCard({
		...markupInputs,
		...signs,
		...buildStatementLines(markupInputs),
		renderFormerNames: () => "",
		renderUseSections: () => "",
		renderSourceList: () => "",
		renderPanel: () => "",
		buildBowl: () => ({
			nameSource: "made#services[0]",
			placed: [{ letter: "SG", index: 2, x: 452, y: 352 }],
			escapedLetter: null,
		}),
	});
	const service = (card, area, at) =>
		cardView.renderServiceCard({
			card,
			pagePath: at,
			article: {
				...article,
				heading: buildCardHeading(card, area),
				numbers: buildCardNumbers(card),
				expansion: buildNameExpansion(card),
				retirementNotes: buildRetirementNotes(card),
			},
		});

	const text = (value, ref) => ({ text: value, ref });

	const announced = { day: "2026-06-30", ref: "made#retirement.announced" };

	const closedToNew = {
		day: "2026-07-30",
		ref: "made#retirement.closed_to_new",
	};

	const ends = { day: "2026-12-31", ref: "made#retirement.ends" };

	const retirement = {
		id: "part",
		entry: "https://made.test/entry",
		status: { word: "status.retiring", value: "ending", set: "fixture.status" },
		replacement: text("Successor", "made#part.replacement"),
		name: text("An example part", "made#part.name"),
		summary: text("A closing part", "made#part.summary"),
	};

	const retirementNotes = (days) => {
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
		return [...listMarkupNodes(parseHtml(html))].filter((node) =>
			node.attributes?.class?.split(" ").includes("retire"),
		);
	};

	describe("the Cloud Sunset links of a card’s retirement notes", () => {
		const partOf = (id, entry) => ({
			...retirement,
			id,
			entry,
			name: text(`Part ${id}`, `made#part-${id}.name`),
		});
		const linksOfCard = (card) =>
			[...listMarkupNodes(parseHtml(service(card, STORAGE, AT)))].filter(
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
			for (const [index, matchedName] of names.entries())
				assert.ok(
					links[index].attributes["aria-label"].includes(matchedName),
					matchedName,
				);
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
			assert.equal(
				new Set(links.map((link) => link.attributes["aria-label"])).size,
				2,
			);
			assert.deepEqual(
				links.map((link) => link.attributes.href),
				["https://made.test/entry-one", "https://made.test/entry-two"],
			);
			assert.deepEqual(
				links.map((link) => link.attributes.target),
				["_blank", "_blank"],
			);
		});

		it("only links the part with a Sunset entry", () => {
			const links = linksFor([
				partOf("one", "https://made.test/entry-one"),
				partOf("two", null),
			]);
			namedDestinations(links, ["Part one"]);
		});
	});

	describe("service", () => {
		it("keeps a figure without a condition free of condition markup", () => {
			const html = service(
				{
					...EBS,
					numbers: [
						{
							condition: null,
							facts: ["made/kind:fact"],
							label: text("Input size", "made#facts[0].label"),
							level: 2,
							of: [],
							unitLabel: null,
							value: text("5 GB", "made#facts[0].text"),
						},
					],
				},
				STORAGE,
				AT,
			);
			assert.match(html, GB_PATTERN);
			assert.doesNotMatch(html, FIG_COND_PATTERN);
		});
		it("marks the bowl’s supplied glyph with its original word index", () => {
			const matchedName = text("Signal for Storage", "made#services[0].name");
			const words = [
				{ word: "Signal", letter: null },
				{ word: "for", letter: null },
				{ word: "Storage", letter: "SG" },
			];
			const html = service(
				{ ...EBS, name: matchedName, unfold: { words, lead: "", tail: "" } },
				STORAGE,
				AT,
			);
			assert.match(html, DATA_LETTER_INDEX_FIELD_PATTERN);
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
			assert.match(html, CLASS_CHECKED_BASED_AWS_PATTERN);
			const other = service(
				{
					...EBS,
					checkedOn: { day: "2024-02-29", ref: "fixture.checked" },
				},
				STORAGE,
				AT,
			);
			const time = [...listMarkupNodes(parseHtml(other))].find(
				(node) => node.name === "time",
			);
			assert.equal(time.attributes.datetime, "2024-02-29");
			assert.equal(
				readTextContent(time.parent),
				"Based on AWS documentation of 29 Feb 2024",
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
					["status-mark", "replacement"],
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
			it(`shows ${title} in the whole-service note`, () => {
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
}
