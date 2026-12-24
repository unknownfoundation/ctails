export function buildComparisonProbe(pageDocument, element) {
	const node = pageDocument.createElement("span");
	node.className = "comparison-probe";
	node.textContent = element.textContent.trim();
	element.appendChild(node);
	return {
		node,
		minimize: () => node.classList.add("probe-minimum"),
		paintWidth(width) {
			node.style.setProperty("--column-width", width + "px");
			node.classList.remove("probe-minimum");
		},
		remove: () => node.remove(),
	};
}

export function buildComparisonFitView({ pageDocument, findElement }) {
	return {
		paintDefaultWidths(table) {
			findElement("colgroup", table)?.remove();
			table.classList.remove("is-fitted");
			table.style.removeProperty("--table-width");
		},
		paintWidths(table, widths, total) {
			const group = pageDocument.createElement("colgroup");
			for (const width of widths) {
				const column = pageDocument.createElement("col");
				column.style.setProperty("--column-width", width + "px");
				group.appendChild(column);
			}
			table.prepend(group);
			table.classList.add("is-fitted");
			table.style.setProperty("--table-width", total + "px");
		},
		paintOverflow(frame, hasOverflow) {
			frame.toggleAttribute("data-overflows", hasOverflow);
			if (hasOverflow) frame.tabIndex = 0;
			else frame.removeAttribute("tabindex");
		},
	};
}
