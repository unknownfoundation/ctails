import { COMPARISON_FRAME } from "../consts/reference-selectors.mjs";

export function buildComparisonControls(
	{
		findElement,
		selectElements,
		readComputedStyle,
		layout,
		pageDocument,
		readingElement,
	},
	buildComparisonProbe,
) {
	return {
		frames: (inView) =>
			selectElements(COMPARISON_FRAME, inView ? readingElement : pageDocument),
		onResize: layout?.onViewportResize,
		tableIn: (frame) => findElement("table", frame),
		readScroll: (frame) => frame.scrollLeft,
		restoreScroll: (frame, position) => {
			frame.scrollLeft = position;
		},
		availableWidth: (frame) => frame.clientWidth,
		isStacked: (table) =>
			readComputedStyle(table.tHead).position === "absolute",
		hasOverflow: (frame) => frame.scrollWidth > frame.clientWidth,
		readColumns(table) {
			const rows = selectElements("tbody tr.type-row", table);
			return Array.from(table.tHead.rows[0].cells, (head, index) => ({
				head,
				cells: rows.map((row) => row.cells[index]),
			}));
		},
		buildTextProbe(element) {
			const probe = buildComparisonProbe(pageDocument, element);
			return {
				minimize: probe.minimize,
				paintWidth: probe.paintWidth,
				remove: probe.remove,
				readWidth: () => probe.node.getBoundingClientRect().width,
				readHeight: () => probe.node.scrollHeight,
				readLineHeight: () =>
					parseFloat(readComputedStyle(probe.node).lineHeight),
			};
		},
		readPadding(element) {
			const style = readComputedStyle(element);
			return (
				parseFloat(style.paddingInlineStart) +
				parseFloat(style.paddingInlineEnd)
			);
		},
		readCell(cell) {
			const text = findElement(
				".type-name, .cell-figure, .yn-w, .cell-value > :first-child:not(svg)",
				cell,
			);
			if (!text) return null;
			const flag = findElement(".flag-mark", cell);
			return {
				text,
				isNumber: text.matches(".cell-figure"),
				condition: findElement(".condition", cell),
				flag,
			};
		},
		readMarkerWidth: (flag) =>
			flag.getBoundingClientRect().width +
			parseFloat(readComputedStyle(flag.parentElement).columnGap),
	};
}
