// Source fields the page may omit, with the condition and reason for each exception.
import { AREA_BRIEF } from "../../../src/cloudsoup/reference/area-services.mjs";
import {
	COST_WORD_BY_LINE_KIND,
	LINE_DEFINITION,
	LINE_PICTURE,
	LINE_PURPOSE,
	SECTION_BY_LINE_KIND,
} from "../../../src/cloudsoup/reference/record-kinds.mjs";
import { FORM_ELSE } from "../../../src/cloudsoup/reference/card-sections.mjs";

// What the adapter hands the templates and the page shows no element of, each with its reason: a text at a path of the
// adapted area (`path`, the form `$.groups[0].services[1].panels.rules[2].lines[3].heading`), of a row of one of
// `kinds` where it names them, where `holds` accepts the value that holds the text and the section it stands in. The
// unit tests hold the page to it.
export const NOT_SHOWN = Object.freeze([
	Object.freeze({
		path: /^\$\.card\.partNotes\[\d+\]\.summary$/,
		holds: () => true,
		reason:
			"A feature notice gives its name, status and successor in one row. The Sunset entry holds the fuller description.",
	}),
	Object.freeze({
		path: /^\$\.card\.panels\.choose\[\d+\]\./,
		holds: (_row, section) => section?.form === FORM_ELSE,
		reason:
			"The card omits the alternatives section. The reference export retains these statements for other uses.",
	}),
	Object.freeze({
		path: /\.(?:definitions|pictures|lines)\[\d+\]\.(?:heading|label)$/,
		holds: (row) =>
			[LINE_DEFINITION, LINE_PICTURE, LINE_PURPOSE].includes(row.kind) ||
			Object.hasOwn(COST_WORD_BY_LINE_KIND, row.kind),
		reason:
			"The lead or named part carries the definition, purpose, picture or cost without a repeated field name.",
	}),
	Object.freeze({
		path: /^\$\.card\.shortName$/,
		holds: (card, _section, value) =>
			value.form === AREA_BRIEF && card.name.text === card.shortName.text,
		reason:
			"the brief card's plate gives its full name, which is also its short name",
	}),
	Object.freeze({
		path: /\.lines\[\d+\]\.(?:heading|label)$/,
		holds: (row, section, value) =>
			(Object.hasOwn(SECTION_BY_LINE_KIND, row.kind) &&
				row.label.text === row.heading.text) ||
			Boolean(
				section?.name.text &&
					(value.path.endsWith(".heading")
						? row.heading.text
						: row.label.text) === section.name.text,
			),
		reason:
			"A generic line label is already conveyed by the heading or the part.",
	}),
]);
