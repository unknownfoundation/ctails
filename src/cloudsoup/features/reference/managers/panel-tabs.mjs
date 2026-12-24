import {
	calculatePanelReadingLine,
	resolveReadingPanel,
} from "../engine/select-reading-panel.mjs";

export function buildPanelTabs(layout, view) {
	let isUpdateScheduled = false;
	let isMovingByTab = false;

	function applyCurrentPanel() {
		isUpdateScheduled = false;
		const marks = layout.readMarks();
		if (!marks) return;
		const top = layout.readBounds(marks).bottom;
		const line = calculatePanelReadingLine(
			top,
			layout.readViewportHeight(),
			layout.readFollowMinimum(),
		);
		const panels = layout.readPanels();
		const target = layout.readPanelTarget();
		function* listMeasuredPanels() {
			for (const panel of panels)
				yield { panel, bounds: layout.readBounds(panel) };
		}
		function findLastPanelAtPageEnd() {
			return layout.readViewportHeight() + layout.readScrollY() >=
				layout.readPageHeight() - layout.readReadingGap()
				? panels.at(-1) || null
				: null;
		}
		const current = resolveReadingPanel({
			panels: listMeasuredPanels,
			line,
			targetPanel: target.panel,
			targetBounds: target.bounds,
			top,
			viewportHeight: layout.readViewportHeight(),
			gap: target.panel && layout.readReadingGap(),
			atEnd: findLastPanelAtPageEnd,
		});
		view.paintCurrentPanel(marks, current && `#${layout.readPanelId(current)}`);
	}

	function bindPanelTabs() {
		layout.onScroll(() => {
			if (!isUpdateScheduled) {
				isUpdateScheduled = true;
				layout.nextFrame(applyCurrentPanel);
			}
		});
		// Native focus restoration when switching tabs must leave the page where the reader left it.
		layout.onTab(() => {
			isMovingByTab = true;
			layout.afterTab(() => {
				isMovingByTab = false;
			});
		});
		layout.onReadingFocus((target) => {
			if (!isMovingByTab) return;
			const marks = layout.readMarks();
			if (!marks || layout.isInside(marks, target)) return;
			const menu = layout.readBounds(marks);
			const bounds = layout.readBounds(target);
			if (menu.top <= 0 && bounds.top < menu.bottom && bounds.bottom > 0)
				layout.scrollTo(target, { block: "start" });
		});
	}

	return { bindPanelTabs, applyCurrentPanel };
}
