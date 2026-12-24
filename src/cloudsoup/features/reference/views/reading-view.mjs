import { paintTopBarHeight } from "../../../shared/header-size.mjs";
import { ROW_BUTTON } from "../consts/reference-selectors.mjs";

export function buildReadingView({ selectElements, root, view, bar }) {
	return {
		showControls() {
			selectElements(ROW_BUTTON).forEach((button) => {
				button.hidden = false;
			});
			if (bar) bar.hidden = false;
		},
		paintInkReady() {
			view.classList.add("inked");
			root.classList.add("inks-ready");
		},
		paintTabsHeight(height) {
			root.style.setProperty("--marks-h", height + "px");
		},
		paintBarHeights({ top, family }) {
			paintTopBarHeight(root, top);
			root.style.setProperty("--fam-h", family + "px");
		},
		paintCurrentPanel(marks, linkAddress) {
			for (const link of selectElements("a", marks)) {
				if (linkAddress && link.getAttribute("href") === linkAddress)
					link.setAttribute("aria-current", "location");
				else link.removeAttribute("aria-current");
			}
		},
	};
}
