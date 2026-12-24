// The judging of one state's geometry at one width, from what the browser measured (measure.mjs): a sideways scroll of the
// page, and, on every element marked data-field (and each descendant of it that hides its overflow), content larger than its
// box (wider or taller than the box that holds it) or cut by an ancestor that hides its overflow. A pure function; it reads
// no page.

// the pixel the browser rounds a size by: a content this much larger than its box is not larger
const ROUNDING = 1;

const exceeds = (size, limit) => size - limit > ROUNDING;

// The findings of a measure at a width, how many elements were read (seen) and how many were not, and the unseen by name.
//   measure: { scrollWidth, elements: [{ from, where, seen, box, clip }] }
//   box:  null for an element with no box of its own (inline), else { width, height, contentWidth, contentHeight, scrollsX, scrollsY, hasAreaCaptionEllipsis }
//   clip: null, or the worst ancestor that hides what it holds: { by, hiddenX, hiddenY } (pixels of the element it hides)
export const judgeMeasure = ({ width, measure }) => {
	const findings = [];
	const unseenNames = [];
	if (measure.scrollWidth > width)
		findings.push(
			`sideways scroll: the page is ${measure.scrollWidth} px wide in a view of ${width} px`,
		);
	let read = 0;
	for (const { from, where, seen, box, clip } of measure.elements) {
		const name = `data-field "${from}" (${where})`;
		if (!seen) {
			unseenNames.push(name);
			continue;
		}
		read++;
		if (
			box &&
			!box.scrollsX &&
			!box.hasAreaCaptionEllipsis &&
			exceeds(box.contentWidth, box.width)
		)
			findings.push(
				`${name}: wider than its box: its content is ${box.contentWidth} px in a box of ${box.width} px`,
			);
		if (box && !box.scrollsY && exceeds(box.contentHeight, box.height))
			findings.push(
				`${name}: taller than its box: its content is ${box.contentHeight} px in a box of ${box.height} px`,
			);
		if (clip && (exceeds(clip.hiddenX, 0) || exceeds(clip.hiddenY, 0)))
			findings.push(
				`${name}: cut by ${clip.by}: ${clip.hiddenX} px of its width and ${clip.hiddenY} px of its height are hidden`,
			);
	}
	return { findings, read, unseen: unseenNames.length, unseenNames };
};
