import { paintTopBarHeight } from "../../../shared/header-size.mjs";
import { ROW_BUTTON } from "../consts/reference-selectors.mjs";

export const buildReadingView = ({
	listReferenceElements,
	root,
	readingElement,
	cardNavigationBar,
}) => {
	return {
		paintControlsVisible() {
			for (const button of listReferenceElements(ROW_BUTTON)) {
				button.hidden = false;
			}
			if (cardNavigationBar) cardNavigationBar.hidden = false;
		},
		paintInkReady() {
			readingElement.classList.add("inked");
			root.classList.add("inks-ready");
		},
		paintTabsHeight(height) {
			root.style.setProperty("--marks-height", `${height}px`);
		},
		paintBarHeights({ top, family }) {
			paintTopBarHeight(root, top);
			root.style.setProperty("--fam-height", `${family}px`);
		},
		paintCurrentPanel(marks, linkAddress) {
			for (const link of listReferenceElements("a", marks)) {
				if (linkAddress && link.getAttribute("href") === linkAddress)
					link.setAttribute("aria-current", "location");
				else link.removeAttribute("aria-current");
			}
		},
	};
};
