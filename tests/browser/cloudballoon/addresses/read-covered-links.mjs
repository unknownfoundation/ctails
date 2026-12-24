// A link of the reading, brought to the middle of the view, takes a press at the centre of each line it fills.
export const coveredReadingLinks = (sectionSelector) => {
	return [...document.querySelectorAll(sectionSelector + " a")]
		.filter((link) => {
			link.scrollIntoView({ block: "center" });
			return [...link.getClientRects()].some(
				({ left, top, right, bottom }) =>
					!link.contains(
						document.elementFromPoint((left + right) / 2, (top + bottom) / 2),
					),
			);
		})
		.map((link) => link.href);
};
