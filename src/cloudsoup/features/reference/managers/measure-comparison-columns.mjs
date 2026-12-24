// Measure with the same face, wrapping and numeric features as the cell that will show the text.
import {
	HEADING_LINES,
	TEXT_LINES,
	NUMBER_LINES,
	CONDITION_LINES,
} from "../consts/comparison-layout.mjs";

const measureComparisonText = (layout, element, lines) => {
	const probe = layout.buildTextProbe(element);
	let widest = Math.ceil(probe.readWidth());
	if (lines === 1) {
		probe.remove();
		return { minimum: widest, preferred: widest };
	}
	probe.minimize();
	const minimum = Math.ceil(probe.readWidth());
	const height = Math.ceil(probe.readLineHeight() * lines);
	let lower = minimum;
	while (lower < widest) {
		const middle = Math.floor((lower + widest) / 2);
		probe.paintWidth(middle);
		if (probe.readHeight() > height) lower = middle + 1;
		else widest = middle;
	}
	probe.remove();
	return { minimum, preferred: widest };
};

export const measureComparisonColumn = (layout, head, cells) => {
	// Give headings two lines when there is room. Their words may wrap further to keep the table in its frame.
	const heading = measureComparisonText(layout, head, HEADING_LINES);
	const headingPadding = layout.readPadding(head);
	let minimum = heading.minimum + headingPadding;
	let preferred = heading.preferred + headingPadding;
	for (const cell of cells) {
		const content = layout.readCell(cell);
		if (!content) continue;
		const { text, isNumber, condition, flag } = content;
		const widths = measureComparisonText(
			layout,
			text,
			isNumber ? NUMBER_LINES : TEXT_LINES,
		);
		const conditionWidth = condition
			? measureComparisonText(layout, condition, CONDITION_LINES).minimum
			: 0;
		const markerWidth = flag ? layout.readMarkerWidth(flag) : 0;
		const padding = layout.readPadding(cell) + layout.readPadding(text);
		minimum = Math.max(
			minimum,
			Math.max(widths.minimum + markerWidth, conditionWidth) + padding,
		);
		preferred = Math.max(
			preferred,
			widths.preferred + markerWidth + padding,
			minimum,
		);
	}
	return { minimum, preferred };
};
