import {
	panelReadingLine,
	selectReadingPanel,
} from "../engine/select-reading-panel.mjs";

export function createPanelTabs(layout, view) {
	let isUpdateScheduled = false;
	let isMovingByTab = false;

	function updateCurrentPanel() {
		isUpdateScheduled = false;
		const marks = layout.readMarks();
		if (!marks) return;
		const top = layout.bounds(marks).bottom;
		const line = panelReadingLine(
			top,
			layout.readViewportHeight(),
			layout.readFollowMinimum(),
		);
		const panels = layout.readPanels();
		const target = layout.readPanelTarget();
		function* measuredPanels() {
			for (const panel of panels) yield { panel, bounds: layout.bounds(panel) };
		}
		function lastPanelAtPageEnd() {
			return layout.readViewportHeight() + layout.readScrollY() >=
				layout.readPageHeight() - layout.readReadingGap()
				? panels.at(-1) || null
				: null;
		}
		const current = selectReadingPanel(
			measuredPanels,
			line,
			target.panel,
			target.bounds,
			top,
			layout.readViewportHeight(),
			target.panel && layout.readReadingGap(),
			lastPanelAtPageEnd,
		);
		view.paintCurrentPanel(marks, current && "#" + layout.readPanelId(current));
	}

	function bindPanelTabs() {
		layout.onScroll(() => {
			if (!isUpdateScheduled) {
				isUpdateScheduled = true;
				layout.nextFrame(updateCurrentPanel);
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
			const menu = layout.bounds(marks);
			const bounds = layout.bounds(target);
			if (menu.top <= 0 && bounds.top < menu.bottom && bounds.bottom > 0)
				layout.scrollTo(target, { block: "start" });
		});
	}

	return { bindPanelTabs, updateCurrentPanel };
}
