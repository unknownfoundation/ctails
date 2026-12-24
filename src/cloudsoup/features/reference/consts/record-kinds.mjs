// Local row kinds and section labels select the card layout.
export const LINE_KIND_DEFINITION = "definition";
export const LINE_KIND_PICTURE = "picture";
export const LINE_KIND_PURPOSE = "purpose";
const LINE_KIND_USE = "use";
const LINE_KIND_INSTEAD = "instead";
const LINE_KIND_REQUIRES = "requires";
export const LINE_KIND_COST_VS = "cost-vs";

// Statements of the same kind use the same section address on every service card.
const SECTION_USE = "use";
const SECTION_ELSE = "else";
export const SECTION_LIMITS = "limits";
export const SECTION_COMPARISON = "comparison";
export const SECTION_BY_LINE_KIND = Object.freeze({
	[LINE_KIND_USE]: SECTION_USE,
	[LINE_KIND_INSTEAD]: SECTION_ELSE,
	constraint: "how-it-works",
	[LINE_KIND_REQUIRES]: "requirements",
	access: "access",
	reach: "connectivity",
	limit: SECTION_LIMITS,
	practice: "best-practices",
	"pays-for": "what-is-paid-for",
	"grows-when": "what-makes-the-bill-grow",
	[LINE_KIND_COST_VS]: "cost-against-a-neighbour",
});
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
