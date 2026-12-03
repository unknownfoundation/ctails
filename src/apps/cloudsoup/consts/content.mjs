// Local row kinds and section labels select the card layout.
export const LINE_DEFINITION = 'definition';
export const NAME_ORDER = new Intl.Collator('en');
export const STATUS_WORD = Object.freeze({ announced: 'status.announced', ended: 'status.ended', ending: 'status.retiring', 'closed-to-new': 'status.noNewCustomers' });
export const LINE_PICTURE = 'picture';
export const LINE_PURPOSE = 'purpose';
const LINE_USE = 'use';
const LINE_INSTEAD = 'instead';
export const LINE_REQUIRES = 'requires';

// the section of a card each kind of the service's own rows stands in: the two of Choosing, the six of Rules
// (config/site.json `rules`) and the three of Cost (config/site.json `cost`); a definition and a picture stand in the
// card's head
export const SECTION_USE = 'use';
export const SECTION_ELSE = 'else';
export const SECTION_LIMITS = 'limits';
export const SECTION_OF_KIND = Object.freeze({ [LINE_USE]: SECTION_USE, [LINE_INSTEAD]: SECTION_ELSE, constraint: 'how-it-works', [LINE_REQUIRES]: 'requirements', access: 'access', reach: 'connectivity', limit: SECTION_LIMITS, practice: 'best-practices', 'pays-for': 'what-is-paid-for', 'grows-when': 'what-makes-the-bill-grow', 'cost-vs': 'cost-against-a-neighbour' });
// Distinct cost sections give each kind its own heading.
export const COST_WORD = Object.freeze({ 'pays-for': 'panel.paysFor', 'grows-when': 'panel.growsWhen', 'cost-vs': 'panel.costVs' });

// The converter keeps the export’s three levels and records which was folded.
export const LEVELS_OPEN = Object.freeze([1, 2]);
export const LEVEL_FOLDED = 3;

// the forms a section's data takes
export const FORM_USE = 'use';
export const FORM_ELSE = 'else';
export const FORM_COMPS = 'comps';
export const FORM_TYPES = 'types';
export const FORM_SETTINGS = 'settings';
export const FORM_RULES = 'rules';

// the forms of an area's page: its overview of groups, an area of brief cards (the index flags it brief-only), an area
// the index names with no file
export const AREA_FULL = 'full';
export const AREA_BRIEF = 'brief';
export const AREA_EMPTY = 'empty';

export const KIND_CHOOSE = 'choose';
export const KIND_PARTS = 'parts';
export const KIND_COST = 'cost';
