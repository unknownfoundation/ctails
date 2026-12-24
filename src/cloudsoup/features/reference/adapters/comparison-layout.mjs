import { COMPARISON_FRAME } from "../consts/reference-selectors.mjs";

const buildComparisonProbe = (pageDocument, element) => {
	const node = pageDocument.createElement("span");
	node.className = "comparison-probe";
	node.textContent = element.textContent.trim();
	element.appendChild(node);
	return {
		node,
		minimize: () => node.classList.add("probe-minimum"),
		paintWidth(width) {
			node.style.setProperty("--column-width", `${width}px`);
			node.classList.remove("probe-minimum");
		},
		remove: () => node.remove(),
	};
};

export const buildComparisonControls = ({
	readReferenceElement,
	listReferenceElements,
	readComputedStyle,
	layout,
	pageDocument,
	readingElement,
}) => {
	return {
		frames: (inView) =>
			listReferenceElements(
				COMPARISON_FRAME,
				inView ? readingElement : pageDocument,
			),
		onResize: layout.onViewportResize,
		tableIn: (frame) => readReferenceElement("table", frame),
		readScroll: (frame) => frame.scrollLeft,
		restoreScroll: (frame, position) => {
			frame.scrollLeft = position;
		},
		availableWidth: (frame) => frame.clientWidth,
		isStacked: (table) =>
			readComputedStyle(table.tHead).position === "absolute",
		hasOverflow: (frame) => frame.scrollWidth > frame.clientWidth,
		readColumns(table) {
			const rows = listReferenceElements("tbody tr.type-row", table);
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
			const text = readReferenceElement(
				".type-name, .cell-figure, .yn-w, .cell-value > :first-child:not(svg)",
				cell,
			);
			if (!text) return null;
			const flag = readReferenceElement(".flag-mark", cell);
			return {
				text,
				isNumber: text.matches(".cell-figure"),
				condition: readReferenceElement(".condition", cell),
				flag,
			};
		},
		readMarkerWidth: (flag) =>
			flag.getBoundingClientRect().width +
			parseFloat(readComputedStyle(flag.parentElement).columnGap),
	};
};
