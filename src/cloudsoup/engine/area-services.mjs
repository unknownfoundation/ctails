// the forms of an area's page: its overview of groups, an area of brief cards (the index flags it brief-only), an area
// the index names with no file
export const AREA_FORM_FULL = "full";
export const AREA_FORM_BRIEF = "brief";
export const AREA_FORM_EMPTY = "empty";

// The export orders definitions for reading. The summary and search must refer to the same leading statement.
export function readFirstDefinition(card) {
	return card.definitions[0] ?? null;
}
