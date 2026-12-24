import { buildBriefServices } from "../../../../../../src/cloudsoup/features/reference/engine/area-reference-services.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildBriefAndEmptyAreas } from "../../../../../../src/cloudsoup/features/reference/views/brief-and-empty-areas.mjs";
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

const { renderBriefArea: briefArea, renderEmptyArea: emptyArea } =
	buildBriefAndEmptyAreas({
		...markupInputs,
		...signs,
		...buildStatementLines(markupInputs),
	});

const STORAGE = { id: "storage", name: { text: "Storage", ref: "area.name" } };

const service = (id, name, definition) => ({
	id,
	name: { text: name, ref: `${id}.name` },
	definitions: definition
		? [
				{
					kind: "definition",
					claim: { text: definition, ref: `${id}.definition` },
				},
			]
		: [],
});

const EBS = service("volume", "Volume", "A block storage volume");

describe("brief area", () => {
	it("puts the checked definition in a collapsed row preview and keeps its disclosure target", () => {
		const area = { ...STORAGE, services: [service("archive", "Archive"), EBS] };
		const nodes = [
			...listMarkupNodes(
				parseHtml(
					briefArea(
						area,
						"cloudsoup/storage/index.html",
						buildBriefServices(area),
					),
				),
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

it("names the supplied area on the empty shelf when it has no cards", () => {
	const markup = emptyArea({ ...STORAGE, groups: [], services: [] });
	const nodes = [...listMarkupNodes(parseHtml(markup))];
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
