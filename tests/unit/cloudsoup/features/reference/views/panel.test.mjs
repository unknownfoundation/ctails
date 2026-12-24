import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPanelView } from "../../../../../../src/cloudsoup/features/reference/views/panel.mjs";
import { buildDomId } from "../../../../../../src/shared/addresses/addresses.mjs";
import {
	readRawWord,
	renderLabelledWord,
} from "../../../../../../src/cloudsoup/build/content/locales.mjs";
import { siteConfig } from "../../../../../../src/cloudsoup/build/content/page-settings.mjs";

const CLASS_SECTION_GROUP_COMPARISON_PATTERN =
	/class="section group-comparison" id="service--storage-comparison"/;
const ID_SERVICE_CHOOSING_CLASS_PATTERN =
	/id="service--choosing--h" class="section-alias"/;
const H3_ID_SERVICE_STORAGE_PATTERN =
	/<h3 id="service--storage-comparison--h" tabindex="-1">Storage<\/h3>/;
const H2_ID_SERVICE_USE_PATTERN =
	/<h2 id="service--use--h" tabindex="-1">Uses<\/h2>/;
const DATA_KIND_RULES_ID_PATTERN =
	/data-kind="rules" id="service--rules" aria-labelledby="service--rules--h"/;
const UL_CLASS_USES_LI_PATTERN =
	/<ul class="uses"[^>]*><li class="use">Copy a record<\/li><li class="use">Keep it safe<\/li><\/ul>/;
const H2_ID_SERVICE_RULES_PATTERN =
	/<h2 id="service--rules--h"[^>]*>.*panel.rules<\/h2>/;
const ID_SERVICE_CHOOSING_CLASS_EXPRESSION =
	/id="service--choosing" class="section-alias"/;
const TABLE_ARIA_LABELLEDBY_SERVICE_PATTERN =
	/<table aria-labelledby="service--storage-comparison--h" data-row="storage-comparison\/service"><\/table>/;

const renderField = ({ text }) => text;

it("labels and addresses a panel from the supplied model", () => {
	const view = buildPanelView({ renderLabelledWord: (key) => key });
	const panel = view.renderPanel(
		{
			panelKind: "rules",
			id: "service--rules",
			label: "panel.rules",
			records: [],
		},
		{},
		"card",
	);
	assert.match(panel, DATA_KIND_RULES_ID_PATTERN);
	assert.match(panel, H2_ID_SERVICE_RULES_PATTERN);
});

it("keeps a use section's legacy addresses and draws each statement in order", () => {
	const service = {
		id: "service",
		name: { text: "Service" },
		panels: {
			choose: [
				{
					id: "use",
					name: { text: "Uses" },
					form: "use",
					lines: [
						{ claim: { text: "Copy a record" } },
						{ claim: { text: "Keep it safe" } },
					],
				},
			],
		},
	};
	const view = buildPanelView({
		buildDomId,
		renderField,
		readRawWord,
		renderLabelledWord,
		siteConfig,
		renderStatementLine: ({ claim }, { tag, className }) =>
			`<${tag} class="${className}">${claim.text}</${tag}>`,
	});
	const markup = view.renderUseSections(service, "card", null);
	assert.match(markup, ID_SERVICE_CHOOSING_CLASS_EXPRESSION);
	assert.match(markup, ID_SERVICE_CHOOSING_CLASS_PATTERN);
	assert.match(markup, H2_ID_SERVICE_USE_PATTERN);
	assert.match(markup, UL_CLASS_USES_LI_PATTERN);
});

it("draws the comparison after the panel's own sections and anchors it to this group", () => {
	const service = {
		id: "service",
		name: { text: "Service" },
		panels: { parts: [] },
	};
	const group = {
		id: "storage",
		name: { text: "Storage" },
		table: { rows: [{ name: service.name }] },
	};
	const view = buildPanelView({
		buildDomId,
		renderField,
		readRawWord,
		renderLabelledWord,
		siteConfig,
		renderComparisonTable: (_table, { headId, currentRow, rowPrefix }) =>
			`<table aria-labelledby="${headId}" data-row="${rowPrefix}${currentRow}"></table>`,
	});
	const markup = view.renderPanel(
		{
			panelKind: "choose",
			id: "choices",
			label: "panel.choosing",
			records: [],
			comparison: group,
		},
		service,
		"card",
	);
	assert.match(markup, CLASS_SECTION_GROUP_COMPARISON_PATTERN);
	assert.match(markup, H3_ID_SERVICE_STORAGE_PATTERN);
	assert.match(markup, TABLE_ARIA_LABELLEDBY_SERVICE_PATTERN);
});
