import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReferencePreparation } from "../../../../../../src/cloudsoup/features/reference/engine/build-reference-preparation.mjs";
import {
	siteConfig,
	readPageSettings,
} from "../../../../../../src/cloudsoup/build/content/page-settings.mjs";

readPageSettings();

const cardFields = {
	name: { text: "Service" },
	shortName: { text: "Service" },
	definitions: [],
	notes: [],
	partNotes: [],
	numbers: [],
};

it("scopes the bowl's field marks to the service name before rendering", () => {
	const preparation = buildReferencePreparation({});
	const card = {
		name: { ref: "cards[service].name" },
		unfold: { words: [{ letter: "A" }] },
	};
	assert.deepEqual(preparation.buildBowl(card), {
		placed: [{ letter: "A", index: 0, x: 452, y: 352, transform: null }],
		escapedLetter: null,
		nameSource: "cards[service]",
	});
});

it("sends the pricing-only Cost panel to the source list and keeps other panels in the article", () => {
	const call = [];
	const pages = ["https://example.test/service"];
	const preparation = buildReferencePreparation({
		siteConfig,
		listCardEvidenceAddresses: ({
			card: targetCard,
			uses,
			otherPanels: sourcePanels,
			cost: currentCost,
		}) => {
			call.push([targetCard, uses, sourcePanels, currentCost]);
			return pages;
		},
	});
	const use = { id: "use", form: "use", lines: [] };
	const choice = { id: "choice", form: "settings", items: [] };
	const pricing = { text: "https://example.test/pricing" };
	const group = { id: "storage" };
	const card = {
		id: "service",
		...cardFields,
		group: group.id,
		pricingPage: pricing,
		panels: { choose: [use, choice], parts: [], rules: [], cost: [] },
	};
	const choosing = {
		panelKind: "choose",
		id: "service--choosing",
		label: "panel.choosing",
		records: [choice],
		comparison: null,
		pricing: null,
	};
	const cost = {
		panelKind: "cost",
		id: "service--cost",
		label: "panel.cost",
		records: [],
		comparison: null,
		pricing,
	};
	const { useSections, otherPanels, ...article } =
		preparation.buildServiceArticle(
			card,
			{
				groups: [{ id: "network" }, group],
			},
			group,
		);
	assert.deepEqual(article, {
		group,
		heading: {
			hasName: true,
			hasIdenticalName: true,
			marksShortName: true,
			hasExpansion: false,
			shortId: "service--short-name",
			definitions: [],
		},
		retirementNotes: [],
		numbers: { heading: "h3", tracks: 1, figures: [] },
		expansion: null,
		present: [choosing, cost],
		cost: null,
		pagesStoodOn: pages,
		costId: "service--cost",
	});
	assert.deepEqual(
		useSections.map(({ record, heading }) => [record, heading.id]),
		[[use, "service--use"]],
	);
	assert.equal(otherPanels[0].id, choosing.id);
	assert.deepEqual(
		otherPanels[0].sections.map(({ record, heading }) => [record, heading.id]),
		[[choice, "service--choice"]],
	);
	assert.deepEqual(call, [[card, [use], [choosing], cost]]);
});

it("keeps a Cost record at its article panel", () => {
	const preparation = buildReferencePreparation({
		siteConfig,
		listCardEvidenceAddresses: () => [],
	});
	const group = { id: "storage" };
	const card = {
		id: "service",
		...cardFields,
		group: group.id,
		panels: {
			choose: [],
			parts: [],
			rules: [],
			cost: [{ id: "paid", form: "rules", lines: [] }],
		},
	};
	const article = preparation.buildServiceArticle(card, { groups: [] }, group);
	assert.equal(article.costId, null);
	assert.equal(article.cost.id, "service--cost");
	assert.deepEqual(article.otherPanels, []);
});
