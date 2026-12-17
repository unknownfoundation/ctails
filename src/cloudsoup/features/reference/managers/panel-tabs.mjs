// ---------- the tabs: the panel being read is marked as the reader scrolls; a press moves to the panel ----------
import {
	view,
	$,
	MARKS,
	px,
	$$,
	PANEL,
	pageDocument,
	main,
} from "../../../adapters/reference-page.mjs";
import {
	panelReadingLine,
	selectReadingPanel,
} from "../../../engine/select-reading-panel.mjs";
import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import { observeKeyboardFocus } from "../../../../shared/keyboard/keyboard.mjs";

let isUpdateScheduled = false;

export function updateCurrentPanel() {
	isUpdateScheduled = false;
	const currentView = view;
	const marks = $(MARKS, currentView);
	if (!marks) return;
	const top = marks.getBoundingClientRect().bottom;
	const line = panelReadingLine(top, window.innerHeight, px("--follow-min"));
	const panels = $$(PANEL, currentView);
	let currentPanel = null;
	// A short fragment target keeps its panel selected while it remains visible under the tabs.
	const id = readFragmentId(location.hash);
	const target = id ? pageDocument.getElementById(id) : null;
	const targetPanel =
		target && currentView.contains(target) ? target.closest(PANEL) : null;
	const targetBounds = targetPanel && target.getBoundingClientRect();
	function* measuredPanels() {
		for (const panel of panels)
			yield { panel, bounds: panel.getBoundingClientRect() };
	}
	function lastPanelAtPageEnd() {
		return window.innerHeight + window.scrollY >=
			pageDocument.documentElement.scrollHeight - px("--s-1")
			? panels[panels.length - 1] || null
			: null;
	}
	currentPanel = selectReadingPanel(
		measuredPanels,
		line,
		targetPanel,
		targetBounds,
		top,
		window.innerHeight,
		targetPanel && px("--s-1"),
		lastPanelAtPageEnd,
	);
	$$("a", marks).forEach((panelLink) => {
		if (
			currentPanel &&
			panelLink.getAttribute("href") === "#" + currentPanel.id
		)
			panelLink.setAttribute("aria-current", "location");
		else panelLink.removeAttribute("aria-current");
	});
}

// Only a Tab press should reveal a link covered by the menu. Switching back to a tab restores its focus too.
let isMovingByTab = false;

export function bindPanelTabs() {
	window.addEventListener(
		"scroll",
		() => {
			if (!isUpdateScheduled) {
				isUpdateScheduled = true;
				window.requestAnimationFrame(updateCurrentPanel);
			}
		},
		{ passive: true },
	);
	observeKeyboardFocus(() => {
		isMovingByTab = true;
		setTimeout(() => {
			isMovingByTab = false;
		}, 0);
	});
	main.addEventListener("focusin", (event) => {
		if (!isMovingByTab) return;
		const marks = $(MARKS, view);
		if (!marks) return;
		if (marks.contains(event.target)) return;
		const menu = marks.getBoundingClientRect();
		const target = event.target.getBoundingClientRect();
		if (menu.top <= 0 && target.top < menu.bottom && target.bottom > 0) {
			event.target.scrollIntoView({ block: "start" });
		}
	});
}
