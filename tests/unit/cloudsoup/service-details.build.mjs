// The card keeps distinct supplied values at the section that owns them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { areaById } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { reference } from "../../../src/cloudsoup/build/templates/presentation.mjs";
import {
	buildAreaPagePath as areaPage,
	buildCardPagePath as cardPage,
} from "../../../src/cloudsoup/build/paths.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { built, DIST } from "../../support/cloudsoup/page-records.mjs";

const storage = areaById.get("storage");
const efs = storage.services.find((card) => card.id === "amazon-efs");
const efsPage = cardPage(storage.id, efs.id);
const s3Page = cardPage(storage.id, "amazon-s3");
const nodes = (markup) => [...listMarkupNodes(parseHtml(markup))];
const hasClass = (node, name) =>
	node.attributes?.class?.split(" ").includes(name);
const byClass = (elements, name) =>
	elements.find((node) => hasClass(node, name));
const byLabel = (elements, label) =>
	elements.filter((node) => node.attributes?.["data-label"] === label);
const renderEfs = (card) =>
	nodes(reference.renderServiceCard(card, storage, efsPage));

describe("Cloud Soup service details", () => {
	for (const [serviceId, section, place, start] of [
		[
			"amazon-rds",
			"how-it-works",
			"rules",
			'Amazon Relational Database Service, "How it works" (Amazon EC2):',
		],
		[
			"amazon-aurora",
			"db-cluster",
			"parts",
			'Amazon Aurora, "database cluster" (Aurora Replica, Cluster endpoint, Primary instance):',
		],
		[
			"amazon-aurora",
			"instance-class-types",
			"choosing",
			'Amazon Aurora, "DB instance class types" (Aurora serverless, Burstable performance, Memory optimized, Optimized Reads):',
		],
		[
			"amazon-aurora",
			"what-makes-the-bill-grow",
			"cost",
			'Amazon Aurora, "What makes the bill grow":',
		],
		[
			"amazon-aurora",
			"how-it-works",
			"rules",
			'Amazon Aurora, "How it works":',
		],
	]) {
		it("builds the " + place + " link at the end of " + section, () => {
			const markup = built(cardPage("databases", serviceId));
			const panel = nodes(markup).find(
				(node) => node.attributes?.id === serviceId + "--" + section,
			);
			const link = panel.children.filter((node) => node.name).at(-1);
			assert.equal(link.name, "a");
			assert.ok(hasClass(link, "web-search-mark"));
			assert.equal(link.attributes["data-web-search"], "section");
			const question = new URL(link.attributes.href).searchParams.get("q");
			assert.ok(question.startsWith(start), question);
			assert.ok(question.endsWith("?"));
		});
	}

	it("moves the visible default to the selected type when the supplied ID changes", () => {
		const card = structuredClone(efs);
		const section = card.panels.parts.find(
			(record) => record.id === "throughput-modes",
		);
		for (const [type, name] of [
			["elastic", "Elastic"],
			["bursting", "Bursting"],
		]) {
			section.defaultType = "amazon-efs/" + type;
			const scope = renderEfs(card).find(
				(node) => node.attributes?.id === "amazon-efs--throughput-modes",
			);
			assert.ok(scope);
			const defaults = byLabel([...listMarkupNodes(scope)], "panel.default");
			assert.equal(defaults.length, 1, name);
			assert.ok(readTextContent(defaults[0].parent).includes(name), name);
		}
	});

	it("renders every use section and a later statement’s distinct heading and label", () => {
		const card = structuredClone(efs);
		const [use] = card.panels.choose;
		const [, row] = use.lines;
		row.heading = { ...row.heading, text: "A distinct heading" };
		row.label = { ...row.label, text: "A distinct label" };
		const second = structuredClone(use);
		second.id = "another-use";
		second.lines[0].claim.text = "A distinct second section claim";
		card.panels.choose.push(second);
		const elements = renderEfs(card);
		const firstUse = elements.find(
			(node) => node.attributes?.id === "amazon-efs--use",
		);
		assert.ok(firstUse);
		assert.ok(readTextContent(firstUse).includes(row.heading.text));
		assert.ok(readTextContent(firstUse).includes(row.label.text));
		const secondUse = elements.find(
			(node) => node.attributes?.id === "amazon-efs--another-use",
		);
		assert.ok(secondUse);
		assert.ok(readTextContent(secondUse).includes(second.lines[0].claim.text));
	});

	it("gives a whole notice its own name when it differs from the plate", () => {
		const card = structuredClone(efs);
		const [note] = structuredClone(
			storage.services.find((candidate) => candidate.partNotes.length)
				.partNotes,
		);
		note.name.text = "A distinct whole notice name";
		card.notes = [note];
		assert.ok(
			readTextContent(byClass(renderEfs(card), "retire")).includes(
				note.name.text,
			),
		);
	});

	it("keeps part definitions and purposes without repeating a field name", () => {
		const elements = nodes(built(efsPage));
		for (const [className, word] of [
			["definition", "Definition"],
			["purpose", "Purpose"],
		]) {
			const lines = elements.filter(
				(node) =>
					hasClass(node, className) &&
					node.parent?.attributes?.class === "type-definition",
			);
			assert.ok(lines.length, word);
			assert.ok(
				lines.every((line) => !byClass([...listMarkupNodes(line)], "label")),
				word,
			);
		}
	});

	it("uses the same short kind words and kind marks in the navigation and panels", () => {
		const elements = nodes(built(s3Page));
		const tabs = [...listMarkupNodes(byClass(elements, "marks"))].filter(
			(node) => node.name === "a",
		);
		assert.deepEqual(tabs.map(readTextContent), [
			"Rules",
			"Parts",
			"Choosing",
			"Cost",
		]);
		for (const tab of tabs) {
			const panel = elements.find(
				(node) => node.attributes?.id === tab.attributes.href.slice(1),
			);
			const heading = [...listMarkupNodes(panel)].find(
				(node) => node.name === "h2",
			);
			assert.equal(readTextContent(heading), readTextContent(tab));
			assert.equal(tab.attributes["data-kind"], panel.attributes["data-kind"]);
			assert.equal(
				byClass([...listMarkupNodes(tab)], "mark").attributes["data-kind"],
				byClass([...listMarkupNodes(heading)], "mark").attributes["data-kind"],
			);
		}
	});

	it("draws facts as a regular section with body-size values and item headings", () => {
		const readStyleToken = readFileSync(
			DIST + "cloudsoup/cloudsoup.css",
			"utf8",
		);
		const elements = nodes(built(cardPage(storage.id, "amazon-fsx")));
		const facts = byClass(elements, "facts");
		assert.ok(hasClass(facts, "section"));
		assert.ok(byClass([...listMarkupNodes(facts)], "section-head"));
		assert.ok(byClass(elements, "figure-tile"));
		for (const [selectors, weight, size] of [
			[["pair-name", "set-name"], "--weight-heavy", "--type-2"],
			[["figure-value", "figure-of"], "--weight-text", "--type-1"],
		]) {
			for (const selector of selectors) {
				assert.match(
					readStyleToken,
					new RegExp(
						String.raw`(?:^|[{},])\s*\.${selector}\s*(?:,[^{}]*)?\{(?:[^}]*;)?\s*font:\s*var\(${weight}\)\s+var\(${size}\)`,
					),
					selector,
				);
			}
		}
	});

	it("keeps the picture before the closed-part rows and draws their individual links", () => {
		const elements = nodes(built(s3Page));
		const picture = byClass(elements, "pictures");
		const parts = byClass(elements, "retire-parts");
		assert.ok(picture && parts);
		assert.ok(elements.indexOf(picture) < elements.indexOf(parts));
		const notes = [...listMarkupNodes(parts)].filter((node) =>
			hasClass(node, "retire"),
		);
		assert.equal(notes.length, 2);
		const s3 = storage.services.find((card) => card.id === "amazon-s3");
		for (const [index, note] of notes.entries()) {
			const entries = [...listMarkupNodes(note)];
			const days = entries
				.filter((node) => node.name === "time")
				.map((node) => node.attributes.datetime);
			assert.deepEqual(days, []);
			const links = entries.filter((node) => node.name === "a");
			assert.deepEqual(links.map(readTextContent), ["Cloud Sunset"]);
			assert.ok(
				links[0].attributes["aria-label"].includes(
					s3.partNotes[index].name.text,
				),
			);
			assert.ok(
				links.every(
					(link) =>
						link.attributes.target === "_blank" &&
						hasClass(link, "source-link") &&
						[...listMarkupNodes(link)].some((node) => node.name === "svg"),
				),
			);
		}
	});

	it("holds the lead in the head after the definitions, and holds none where the card has no lead", () => {
		const head = byClass(nodes(built(efsPage)), "service-head");
		const inHead = [...listMarkupNodes(head)];
		assert.ok(byClass(inHead, "pictures"), "the lead is not in the head");
		assert.ok(
			inHead.indexOf(byClass(inHead, "definitions")) <
				inHead.indexOf(byClass(inHead, "pictures")),
			"the lead is not after the definitions",
		);
		const withoutLead = nodes(built(cardPage("databases", "amazon-keyspaces")));
		assert.ok(byClass(withoutLead, "service-head"));
		assert.equal(
			withoutLead.some((node) => hasClass(node, "pictures")),
			false,
		);
	});

	it("puts the retirement note of a card directly under the name’s plate, before the lead, in the document too", () => {
		const [note] = structuredClone(
			storage.services.find((candidate) => candidate.partNotes.length)
				.partNotes,
		);
		const card = { ...structuredClone(efs), notes: [note] };
		const head = byClass(renderEfs(card), "service-head");
		const order = head.children
			.filter((child) => child.attributes)
			.map((child) => child.attributes.class.split(" ")[0]);
		assert.deepEqual(order.slice(0, 2), ["masthead", "retire"]);
		assert.ok(
			order.indexOf("pictures") > order.indexOf("retire"),
			"the lead does not follow the note",
		);
	});

	it("retains the published Choosing and How it works heading targets beside their content", () => {
		for (const [page, id, words] of [
			[
				cardPage("compute", "aws-amplify"),
				"aws-amplify--choosing",
				"When to use",
			],
			[
				cardPage("compute", "aws-amplify"),
				"aws-amplify--choosing--h",
				"When to use",
			],
			[efsPage, "amazon-efs--how-it-works--h", "How it works"],
		]) {
			const elements = nodes(built(page));
			const target = elements.find((node) => node.attributes?.id === id);
			assert.ok(target, id);
			const section =
				target.name === "section"
					? target
					: target.parent.name === "section"
						? target.parent
						: target.parent.parent;
			assert.ok(readTextContent(section).includes(words), id);
		}
	});

	it("keeps area squares after removing their masthead counts", () => {
		for (const [page, content] of [[areaPage("storage"), "overview-group"]]) {
			const elements = nodes(built(page));
			assert.ok(byClass(elements, content), page);
			assert.ok(
				!byClass(
					[...listMarkupNodes(byClass(elements, "overview-head"))],
					"soup-tab",
				),
				page,
			);
		}
	});
});
