import { COMPARISON_FRAME } from "../consts/reference-selectors.mjs";

export function connectComparisonLayout(
	{ $, $$, browser, computedStyle, pageDocument, view },
	createComparisonProbe,
) {
	return {
		frames: (inView) => $$(COMPARISON_FRAME, inView ? view : pageDocument),
		onResize: (refit) => browser.addEventListener("resize", refit),
		tableIn: (frame) => $("table", frame),
		readScroll: (frame) => frame.scrollLeft,
		restoreScroll: (frame, position) => {
			frame.scrollLeft = position;
		},
		availableWidth: (frame) => frame.clientWidth,
		isStacked: (table) => computedStyle(table.tHead).position === "absolute",
		hasOverflow: (frame) => frame.scrollWidth > frame.clientWidth,
		readColumns(table) {
			const rows = $$("tbody tr.ty-row", table);
			return Array.from(table.tHead.rows[0].cells, (head, index) => ({
				head,
				cells: rows.map((row) => row.cells[index]),
			}));
		},
		probeText(element) {
			const probe = createComparisonProbe(pageDocument, element);
			return {
				minimize: probe.minimize,
				setWidth: probe.setWidth,
				remove: probe.remove,
				readWidth: () => probe.node.getBoundingClientRect().width,
				readHeight: () => probe.node.scrollHeight,
				readLineHeight: () => parseFloat(computedStyle(probe.node).lineHeight),
			};
		},
		readPadding(element) {
			const style = computedStyle(element);
			return (
				parseFloat(style.paddingInlineStart) +
				parseFloat(style.paddingInlineEnd)
			);
		},
		readCell(cell) {
			const text = $(
				".ty-name, .n, .yn-w, .cell-value > :first-child:not(svg)",
				cell,
			);
			if (!text) return null;
			const flag = $(".flag-mark", cell);
			return {
				text,
				isNumber: text.matches(".n"),
				condition: $(".cond", cell),
				flag,
			};
		},
		readMarkerWidth: (flag) =>
			flag.getBoundingClientRect().width +
			parseFloat(computedStyle(flag.parentElement).columnGap),
	};
}
