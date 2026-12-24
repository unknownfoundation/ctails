export const buildComparisonFitView = ({
	pageDocument,
	readReferenceElement,
}) => {
	return {
		paintDefaultWidths(table) {
			readReferenceElement("colgroup", table)?.remove();
			table.classList.remove("is-fitted");
			table.style.removeProperty("--table-width");
		},
		paintWidths(table, widths, total) {
			const group = pageDocument.createElement("colgroup");
			for (const width of widths) {
				const column = pageDocument.createElement("col");
				column.style.setProperty("--column-width", `${width}px`);
				group.appendChild(column);
			}
			table.prepend(group);
			table.classList.add("is-fitted");
			table.style.setProperty("--table-width", `${total}px`);
		},
		paintOverflow(frame, hasOverflow) {
			frame.toggleAttribute("data-overflows", hasOverflow);
			if (hasOverflow) frame.tabIndex = 0;
			else frame.removeAttribute("tabindex");
		},
	};
};
