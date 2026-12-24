// Local row kinds and section labels select the card layout.
export const LINE_KIND_DEFINITION = "definition";

export const LINE_KIND_PICTURE = "picture";

export const LINE_KIND_PURPOSE = "purpose";

export const LINE_KIND_COST_VS = "cost-vs";

// Statements of the same kind use the same section address on every service card.
export const STATEMENT_LINE_KINDS = Object.freeze([
	"use",
	"instead",
	"constraint",
	"requires",
	"access",
	"reach",
	"limit",
	"practice",
	"pays-for",
	"grows-when",
	LINE_KIND_COST_VS,
]);

// Distinct cost sections give each kind its own heading.
export const COST_WORD_BY_LINE_KIND = Object.freeze({
	"pays-for": "panel.paysFor",
	"grows-when": "panel.growsWhen",
	[LINE_KIND_COST_VS]: "panel.costVs",
});

export const PANEL_CHOOSE = "choose";

export const PANEL_PARTS = "parts";

export const PANEL_COST = "cost";

// the forms a section's data takes
export const RECORD_FORM_USE = "use";

export const RECORD_FORM_ELSE = "else";

export const RECORD_FORM_COMPONENTS = "comps";

export const RECORD_FORM_TYPES = "types";

export const RECORD_FORM_SETTINGS = "settings";

export const RECORD_FORM_RULES = "rules";

// Each kind of section that can select a web-search route.
export const SECTION_LIMITS = "limits";

export const SECTION_COMPARISON = "comparison";

export const SEARCH_SECTIONS = Object.freeze([
	RECORD_FORM_USE,
	RECORD_FORM_ELSE,
	"how-it-works",
	"requirements",
	"access",
	"connectivity",
	SECTION_LIMITS,
	"best-practices",
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_SETTINGS,
	RECORD_FORM_TYPES,
	SECTION_COMPARISON,
	"what-is-paid-for",
	"what-makes-the-bill-grow",
	"cost-against-a-neighbour",
]);

export const SEARCH_SECTIONS_WITHOUT_LINK = Object.freeze([
	RECORD_FORM_USE,
	RECORD_FORM_ELSE,
]);
