// Local row kinds and section labels select the card layout.
export const LINE_DEFINITION = "definition";
export const LINE_PICTURE = "picture";
export const LINE_PURPOSE = "purpose";
const LINE_USE = "use";
const LINE_INSTEAD = "instead";
const LINE_REQUIRES = "requires";

// Statements of the same kind use the same section address on every service card.
export const SECTION_USE = "use";
export const SECTION_ELSE = "else";
export const SECTION_LIMITS = "limits";
export const SECTION_COMPARISON = "comparison";
export const SECTION_BY_LINE_KIND = Object.freeze({
	[LINE_USE]: SECTION_USE,
	[LINE_INSTEAD]: SECTION_ELSE,
	constraint: "how-it-works",
	[LINE_REQUIRES]: "requirements",
	access: "access",
	reach: "connectivity",
	limit: SECTION_LIMITS,
	practice: "best-practices",
	"pays-for": "what-is-paid-for",
	"grows-when": "what-makes-the-bill-grow",
	"cost-vs": "cost-against-a-neighbour",
});
// Distinct cost sections give each kind its own heading.
export const COST_WORD_BY_LINE_KIND = Object.freeze({
	"pays-for": "panel.paysFor",
	"grows-when": "panel.growsWhen",
	"cost-vs": "panel.costVs",
});

// The converter keeps the export’s three levels and records which was folded.
export const LEVELS_OPEN = Object.freeze([1, 2]);
export const FOLDED_LEVEL = 3;
