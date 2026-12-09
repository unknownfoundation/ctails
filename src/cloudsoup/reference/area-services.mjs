// The first brief definition is open before a reader interacts with the area.
// the forms of an area's page: its overview of groups, an area of brief cards (the index flags it brief-only), an area
// the index names with no file
export const AREA_FULL = 'full';
export const AREA_BRIEF = 'brief';
export const AREA_EMPTY = 'empty';

export function prepareBriefServices(area) {
  return area.services.map((card, index) => ({ card, isOpen: index === 0 }));
}

// The export orders definitions for reading. The summary and search must refer to the same leading statement.
export function selectFirstDefinition(card) {
  return card.definitions[0] ?? null;
}

export function selectGroupDescription(group) {
  return group.statement ?? group.question;
}

// The overview describes the whole service. Part retirements have their own entries on its card.
export function wholeServiceStatus(card) {
  return card.notes[0]?.status ?? null;
}
