// Statement and section headings share the same visible vocabulary.
import {
	COST_WORD_BY_LINE_KIND,
	LINE_KIND_DEFINITION,
	LINE_KIND_PICTURE,
	LINE_KIND_PURPOSE,
	STATEMENT_LINE_KINDS,
} from "../../../consts/record-kinds.mjs";

// Identical words already on the section heading or the same line need only one visible label.
export const selectLineLabels = (record, sectionName, labelText) => {
	if (
		[LINE_KIND_DEFINITION, LINE_KIND_PICTURE, LINE_KIND_PURPOSE].includes(
			record.kind,
		) ||
		Object.hasOwn(COST_WORD_BY_LINE_KIND, record.kind)
	)
		return [];
	const section = sectionName && labelText(sectionName);
	const heading = labelText(record.heading);
	const label = record.label && labelText(record.label);
	// When the kind supplies the label, an identical record heading adds no information.
	if (STATEMENT_LINE_KINDS.includes(record.kind) && heading === label)
		return [];
	const labels = [];
	if (heading !== section && heading !== label) labels.push(record.heading);
	if (record.label && label !== section) labels.push(record.label);
	return labels;
};

export const resolvePartLineClass = (record) => {
	if (record.kind === LINE_KIND_DEFINITION) {
		return LINE_KIND_DEFINITION;
	}
	if (record.kind === LINE_KIND_PURPOSE) {
		return LINE_KIND_PURPOSE;
	}
	return "more-line";
};
