import { paintTopBarHeight } from "../../../shared/header-size.mjs";
import { ROW_BUTTON } from "../consts/reference-selectors.mjs";

export function connectReadingView({ $$, root, view, bar }) {
	return {
		showControls() {
			$$(ROW_BUTTON).forEach((button) => {
				button.hidden = false;
			});
			if (bar) bar.hidden = false;
		},
		inkView() {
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
		paintCurrentPanel(marks, href) {
			for (const link of $$("a", marks)) {
				if (href && link.getAttribute("href") === href)
					link.setAttribute("aria-current", "location");
				else link.removeAttribute("aria-current");
			}
		},
	};
}
