import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildPanelSectionGroups,
	listUseRecords,
	buildPartsSection,
	buildSectionHeading,
	buildServicePanels,
	buildStatementSection,
	resolveOwningComponent,
	selectLeadingUses,
} from "../../../../../../src/cloudsoup/features/reference/engine/card-sections.mjs";
import { siteConfig } from "../../../../../../src/cloudsoup/build/content/page-settings.mjs";
import {
	cardById,
	groupById,
} from "../../../../../../src/cloudsoup/build/content/read-reference.mjs";

const NAMES_UNKNOWN_DEFAULT_TYPE_PATTERN = /names unknown default type missing/;
const PANEL_SERVICE_STRAY_NAMES_PATTERN =
	/panel: service\/stray names unknown component missing/;

it("keeps the service's Rules, Components, Choose and Cost tabs in reading order", () => {
	const service = cardById.get("amazon-s3");
	const panels = buildServicePanels(
		service,
		groupById.get(service.group),
		siteConfig,
	);
	assert.deepEqual(
		panels.map(({ id }) => id),
		[
			"amazon-s3--rules",
			"amazon-s3--parts",
			"amazon-s3--choosing",
			"amazon-s3--cost",
		],
	);
});

const use = { id: "use", form: "use" };
const moreUses = { id: "other-use", form: "use" };
const alternative = { id: "alternative", form: "else" };
const option = { id: "standard", name: { text: "Standard" } };
const member = { id: "component", name: { text: "Component" } };
const parts = { id: "pieces", form: "comps", items: [member] };
const types = {
	id: "types",
	form: "types",
	component: member.id,
	items: [option],
};
const settings = { id: "settings", form: "settings", component: member.id };
const pricing = {
	text: "https://example.test/prices",
	ref: "service.pricing_page",
};

it("keeps uses and alternatives out of the Choosing panel while moving Types into it", () => {
	const service = {
		id: "service",
		panels: {
			choose: [use, alternative, settings],
			parts: [parts, types],
			rules: [],
			cost: [],
		},
		pricingPage: pricing,
	};
	const matching = { table: { rows: [{ type: service.id }] } };
	assert.deepEqual(buildServicePanels(service, matching, siteConfig), [
		{
			panelKind: "parts",
			id: "service--parts",
			label: "panel.parts",
			records: [parts],
			comparison: null,
			pricing: null,
		},
		{
			panelKind: "choose",
			id: "service--choosing",
			label: "panel.choosing",
			records: [settings, types],
			comparison: matching,
			pricing: null,
		},
		{
			panelKind: "cost",
			id: "service--cost",
			label: "panel.cost",
			records: [],
			comparison: null,
			pricing,
		},
	]);
});

it("drops a comparison without the current service but keeps one that supplies the entire panel", () => {
	const service = {
		id: "service",
		panels: { choose: [], parts: [], rules: [], cost: [] },
	};
	assert.deepEqual(
		buildServicePanels(
			service,
			{ table: { rows: [{ type: "other" }] } },
			siteConfig,
		),
		[],
	);
	const matching = { table: { rows: [{ type: service.id }] } };
	assert.deepEqual(
		buildServicePanels(service, matching, siteConfig).map(
			({ comparison }) => comparison,
		),
		[matching],
	);
});

it("gives only the first leading use the old Choosing addresses when its panel is absent", () => {
	const card = {
		id: "service",
		panels: { choose: [use, alternative, moreUses] },
	};
	assert.deepEqual(listUseRecords(card), [use, moreUses]);
	assert.deepEqual(selectLeadingUses(card, null, "choosing"), [
		{ record: use, aliases: ["service--choosing", "service--choosing--h"] },
		{ record: moreUses, aliases: [] },
	]);
	assert.deepEqual(
		selectLeadingUses(card, {}, "choosing").map(({ aliases }) => aliases),
		[[], []],
	);
});

it("associates a Types section with its named Component and keeps independent sections separate", () => {
	const card = { id: "service", panels: { parts: [types, parts] } };
	assert.equal(resolveOwningComponent(types, card), member);
	assert.equal(resolveOwningComponent(settings, card), null);
	assert.equal(resolveOwningComponent({ form: "types" }, card), null);
	assert.deepEqual(buildPanelSectionGroups("parts", [parts, types]), {
		owned: [types],
		independent: [parts],
	});
	assert.deepEqual(buildPanelSectionGroups("choose", [types]), {
		owned: [],
		independent: [types],
	});
});

it("selects only the requested default type and rejects an unknown one", () => {
	const record = {
		id: "types",
		items: [option, member],
		defaultType: member.id,
		table: null,
	};
	assert.deepEqual(buildPartsSection(record, true), {
		selected: member,
		table: null,
		tracks: 1,
	});
	assert.deepEqual(buildPartsSection({ ...record, defaultType: null }, false), {
		selected: null,
		table: null,
		tracks: 2,
	});
	assert.throws(
		() => buildPartsSection({ ...record, defaultType: "missing" }, false),
		new RegExp(NAMES_UNKNOWN_DEFAULT_TYPE_PATTERN),
	);
});

it("gives Limits a second column only when a named table adds its link below a line", () => {
	const withTable = { ...types, name: { text: "Types" }, table: {} };
	const card = { panels: { parts: [parts, types, withTable] } };
	assert.deepEqual(buildStatementSection({ id: "limits", lines: [{}] }, card), {
		names: [withTable.name],
		tracks: 2,
	});
	assert.deepEqual(buildStatementSection({ id: "access", lines: [{}] }, card), {
		names: [],
		tracks: 1,
	});
});

it("omits unlinked type names when a Limits heading has no named table", () => {
	const card = {
		panels: {
			parts: [
				parts,
				types,
				{ ...settings, name: { text: "Settings" }, table: {} },
			],
		},
	};
	assert.deepEqual(buildStatementSection({ id: "limits", lines: [{}] }, card), {
		names: [],
		tracks: 1,
	});
});

it("keeps a rules section's own search topic, targets and named cost comparison in order", () => {
	const record = {
		id: "limits",
		form: "rules",
		lines: [
			{ target: { name: { text: "Target" } } },
			{ kind: "cost-vs", claim: { text: "Compared with archive" } },
			{ kind: "limit", claim: { text: "Not a search subject" } },
		],
	};
	const sibling = { ...types, id: "other-types" };
	assert.deepEqual(
		buildSectionHeading({
			record,
			card: { id: "service" },
			isNested: true,
			owned: [types, sibling],
		}),
		{
			id: "service--limits",
			isUse: false,
			heading: "h5",
			partHeading: "h6",
			sectionsByComponent: new Map([[member.id, [types, sibling]]]),
			searchKind: "limits",
			subjects: ["Target", "Compared with archive"],
		},
	);
});

it("gives a lead use the high heading and no related search subjects when none were supplied", () => {
	assert.deepEqual(
		buildSectionHeading({
			record: { ...use, lines: [] },
			card: { id: "service" },
			isNested: false,
			owned: [],
		}),
		{
			id: "service--use",
			isUse: true,
			heading: "h2",
			partHeading: "h4",
			sectionsByComponent: new Map(),
			searchKind: "use",
			subjects: [],
		},
	);
});

it("refuses a section of any form that names a component the card does not have", () => {
	const strayed = { id: "stray", form: "settings", component: "missing" };
	const card = {
		id: "service",
		panels: { choose: [strayed], parts: [parts], rules: [], cost: [] },
	};
	assert.throws(
		() => buildServicePanels(card, null, siteConfig),
		new RegExp(PANEL_SERVICE_STRAY_NAMES_PATTERN),
	);
});
