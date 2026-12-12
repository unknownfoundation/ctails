// Measure with the same face, wrapping and numeric features as the cell that will show the text.
import { pageDocument, $ } from "../../../adapters/reference-page.mjs";

function measureComparisonText(element, lines) {
	const probe = pageDocument.createElement("span");
	probe.style.cssText =
		"position:absolute;visibility:hidden;display:block;inline-size:max-content;";
	probe.textContent = element.textContent.trim();
	element.appendChild(probe);
	let widest = Math.ceil(probe.getBoundingClientRect().width);
	if (lines === 1) {
		probe.remove();
		return { minimum: widest, preferred: widest };
	}
	probe.style.inlineSize = "min-content";
	const minimum = Math.ceil(probe.getBoundingClientRect().width);
	const height = Math.ceil(
		parseFloat(getComputedStyle(probe).lineHeight) * lines,
	);
	let lower = minimum;
	while (lower < widest) {
		const middle = Math.floor((lower + widest) / 2);
		probe.style.inlineSize = middle + "px";
		if (probe.scrollHeight > height) lower = middle + 1;
		else widest = middle;
	}
	probe.remove();
	return { minimum: minimum, preferred: widest };
}

function measureCellPadding(element) {
	const style = getComputedStyle(element);
	return (
		parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd)
	);
}

export function measureComparisonColumn(head, cells) {
	// Give headings two lines when there is room. Their words may wrap further to keep the table in its frame.
	const heading = measureComparisonText(head, 2);
	const headingPadding = measureCellPadding(head);
	let minimum = heading.minimum + headingPadding;
	let preferred = heading.preferred + headingPadding;
	cells.forEach((cell) => {
		const text = $(
			".ty-name, .n, .yn-w, .cell-value > :first-child:not(svg)",
			cell,
		);
		if (!text) return;
		const flag = $(".flag-mark", cell);
		const widths = measureComparisonText(text, text.matches(".n") ? 1 : 2);
		const condition = $(".cond", cell);
		const conditionWidth = condition
			? measureComparisonText(condition, 2).minimum
			: 0;
		const markerWidth = flag
			? flag.getBoundingClientRect().width +
				parseFloat(getComputedStyle(flag.parentElement).columnGap)
			: 0;
		const padding = measureCellPadding(cell) + measureCellPadding(text);
		minimum = Math.max(
			minimum,
			Math.max(widths.minimum + markerWidth, conditionWidth) + padding,
		);
		preferred = Math.max(
			preferred,
			widths.preferred + markerWidth + padding,
			minimum,
		);
	});
	return { minimum: minimum, preferred: preferred };
}
