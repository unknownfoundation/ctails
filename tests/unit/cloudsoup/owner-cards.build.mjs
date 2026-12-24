// The owners' four changes to the information and links inside a service card.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { buildCardPagePath as cardPage } from "../../../src/cloudsoup/build/paths.mjs";
import { areas as AREAS } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { built, cardArticle } from "../../support/cloudsoup/page-records.mjs";

const s3 = AREAS.find((area) => area.id === "storage").services.find(
	(card) => card.id === "amazon-s3",
);
const card = (area, record) => [
	...listMarkupNodes(cardArticle(built(cardPage(area, record.id)), record)),
];
const has = (node, name) => node.attributes?.class?.split(" ").includes(name);
const s3Nodes = () => card("storage", s3);

it("OW.01 every card has a coloured, non-link group pill under its name", () => {
	const readStyleToken = readFileSync(
		new URL("../../../dist/cloudsoup/cloudsoup.css", import.meta.url),
		"utf8",
	);
	assert.match(readStyleToken, /\.soup-tabs[^{}]*\{[^}]*--r-pill/);
	for (const { id, services } of AREAS)
		for (const service of services) {
			const heading = card(id, service).find((node) => has(node, "soup-tabs"));
			assert.equal(heading.name, "h2", service.id);
			assert.ok(
				![...listMarkupNodes(heading)].some((node) => node.name === "a"),
				service.id,
			);
		}
});

it("OW.02 card prose keeps the words of in-card jumps in plain text", () => {
	const subjects = s3Nodes().filter(
		(node) => has(node, "ours") || has(node, "see"),
	);
	const links = subjects
		.flatMap((subject) => [...listMarkupNodes(subject)])
		.filter(
			(node) => node.name === "a" && node.attributes.href.startsWith("#"),
		);
	assert.deepEqual(links.map(readTextContent), []);
	assert.match(subjects.map(readTextContent).join("\n"), /Object Lock/);
	assert.match(subjects.map(readTextContent).join("\n"), /Storage classes/);
});

for (const [areaId, id] of [
	["migration", "aws-transform"],
	["storage", "amazon-efs"],
]) {
	it(`${id} has no inline jumps in its running text`, () => {
		const area = AREAS.find((candidate) => candidate.id === areaId);
		const service = area.services.find((candidate) => candidate.id === id);
		const links = card(areaId, service).filter(
			(node) => node.name === "a" && has(node, "to"),
		);
		assert.deepEqual(links, []);
	});
}

it("OW.03 each retired S3 feature names the feature once and links to Sunset", () => {
	const notices = s3Nodes().filter(
		(node) => has(node, "is-part") && has(node, "retire"),
	);
	assert.deepEqual(
		notices.map((node) =>
			[...listMarkupNodes(node)]
				.filter((child) => child.name === "a")
				.map(readTextContent),
		),
		s3.partNotes.map(() => ["Cloud Sunset"]),
	);
	assert.ok(
		notices.every(
			(node, index) =>
				readTextContent(node).split(s3.partNotes[index].name.text).length === 2,
		),
	);
	assert.ok(
		notices.every((node) => !readTextContent(node).includes("Announced")),
	);
	assert.ok(
		notices.every((node) =>
			/cloudsunset\/index.html#/.test(
				[...listMarkupNodes(node)].find((child) => child.name === "a")
					.attributes.href,
			),
		),
	);
	const readStyleToken = readFileSync(
		resolveSourceUrl("src/cloudsoup/features/reference/views/service-card.css"),
		"utf8",
	);
	assert.match(
		readStyleToken,
		/\.retire-parts\s*\{[^}]*grid-template-columns: max-content max-content minmax\(0, 1fr\) max-content/,
	);
	assert.match(
		readStyleToken,
		/\.retire\.is-part\s*\{[^}]*grid-template-columns: subgrid/,
	);
	for (const row of notices) {
		const [name, status, successor, link] = row.children.filter(
			(node) => node.name,
		);
		assert.ok(has(name, "part-name"));
		assert.ok(has(status, "st"));
		assert.ok(has(successor, "repl"));
		assert.equal(link.name, "a");
	}
});

it("OW.04 every Soup Search the web button has its outward mark", () => {
	const links = [
		...listMarkupNodes(parseHtml(built(cardPage("storage", s3.id)))),
	].filter((node) => node.attributes?.["data-web-search"]);
	assert.ok(links.length);
	assert.ok(
		links.every((link) =>
			[...listMarkupNodes(link)].some(
				(node) =>
					node.name === "path" && node.attributes.d.startsWith("M13 5h6"),
			),
		),
	);
});

for (const [serviceId, count] of [
	["amazon-workspaces", 3],
	["amazon-timestream", 1],
]) {
	it(`names each built ${serviceId} retirement link by its individual part`, () => {
		const area = AREAS.find(({ services }) =>
			services.some(({ id }) => id === serviceId),
		);
		const service = area.services.find(({ id }) => id === serviceId);
		assert.equal(service.partNotes.length, count);
		const links = card(area.id, service).filter(
			(node) =>
				node.name === "a" &&
				has(node, "source-link") &&
				has(node.parent, "is-part"),
		);
		assert.deepEqual(
			links.map(readTextContent),
			service.partNotes.map(() => "Cloud Sunset"),
		);
		for (const [index, note] of service.partNotes.entries())
			assert.ok(links[index].attributes["aria-label"].includes(note.name.text));
	});
}
