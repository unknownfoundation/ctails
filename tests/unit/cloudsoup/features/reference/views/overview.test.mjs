import { buildOverviewGroups } from "../../../../../../src/cloudsoup/features/reference/engine/area-reference-services.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildOverview } from "../../../../../../src/cloudsoup/features/reference/views/overview.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../../src/shared/build/html.mjs";
import {
	markupInputs,
	signs,
} from "../../../../../fixtures/cloudsoup/reference-presentation.mjs";

const CLASS_OVERVIEW_SERVICE_LINK_PATTERN = /class="overview-service-link"/;

const NOCARD_PATTERN = /nocard/;

const { renderOverview: overview, renderServiceRow } = buildOverview({
	...markupInputs,
	...signs,
});

const group = (id, services = []) => ({
	id,
	name: { text: id, ref: `made#${id}.name` },
	statement: null,
	services,
});

const AT = "cloudsoup/made/index.html";

it("draws no section for a group that was set aside", () => {
	const shown = [
		group("first", [
			{
				id: "one",
				shortName: { text: "One", ref: "made#one" },
				formerNames: [],
				notes: [],
				icon: null,
				name: { text: "One", ref: "made#one.name" },
			},
		]),
	];
	const sections = [
		...listMarkupNodes(
			parseHtml(
				overview(
					{
						systems: [],
						id: "storage",
						name: { text: "Storage", ref: "made#area" },
						groups: shown,
					},
					AT,
					buildOverviewGroups({ groups: shown }),
				),
			),
		),
	].filter((node) => node.attributes?.["data-group"]);
	assert.deepEqual(
		sections.map((node) => node.attributes["data-group"]),
		["first"],
	);
});

it("draws a matching live service with the search card's result row", () => {
	const html = renderServiceRow({
		card: {
			id: "one",
			shortName: { text: "One", ref: "made#one" },
			formerNames: [],
			notes: [],
			name: { text: "One", ref: "made#one.name" },
		},
		status: null,
		area: { id: "storage" },
		pagePath: AT,
		options: { isSearchResult: true, definition: null },
	});
	assert.match(html, CLASS_OVERVIEW_SERVICE_LINK_PATTERN);
	assert.doesNotMatch(html, NOCARD_PATTERN);
});
