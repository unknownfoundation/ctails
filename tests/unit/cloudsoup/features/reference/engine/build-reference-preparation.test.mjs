import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReferencePreparation } from "../../../../../../src/cloudsoup/features/reference/engine/build-reference-preparation.mjs";
import { siteConfig } from "../../../../../../src/cloudsoup/build/content/page-settings.mjs";

const CARD_SERVICE_NAMES_UNKNOWN_PATTERN =
	/card service names unknown group missing/;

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
			otherPanels,
			cost: currentCost,
		}) => {
			call.push([targetCard, uses, otherPanels, currentCost]);
			return pages;
		},
	});
	const use = { id: "use", form: "use" };
	const choice = { id: "choice", form: "settings" };
	const pricing = { text: "https://example.test/pricing" };
	const group = { id: "storage" };
	const card = {
		id: "service",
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
	assert.deepEqual(
		preparation.buildServiceArticle(card, {
			groups: [{ id: "network" }, group],
		}),
		{
			group,
			present: [choosing, cost],
			choosing,
			cost,
			otherPanels: [choosing],
			pagesStoodOn: pages,
			costId: "service--cost",
		},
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
		group: group.id,
		panels: {
			choose: [],
			parts: [],
			rules: [],
			cost: [{ id: "paid", form: "rules" }],
		},
	};
	const article = preparation.buildServiceArticle(card, { groups: [] }, group);
	assert.equal(article.costId, null);
	assert.equal(article.cost.id, "service--cost");
	assert.deepEqual(article.otherPanels, []);
});

it("identifies an unknown card group before attempting to prepare the article", () => {
	const preparation = buildReferencePreparation({ siteConfig });
	assert.throws(
		() =>
			preparation.buildServiceArticle(
				{ id: "service", group: "missing" },
				{ groups: [] },
			),
		new RegExp(CARD_SERVICE_NAMES_UNKNOWN_PATTERN),
	);
});
