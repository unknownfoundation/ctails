// Opening a link in another tab keeps this sitting available in its own tab.
import { sittingState } from "./sitting-state.mjs";
import { hideOpenDialog, showDialog } from "./dialogs.mjs";
import { isInSiteBar } from "../../../../shared/navigation/bind-site-bar.mjs";
import { readQuizElement } from "../../../adapters/core.mjs";
import {
	LINK_WITH_ADDRESS,
	LEAVE_DIALOG_ID,
	LEAVE_CONTROL,
} from "../consts/quiz-selectors.mjs";
import { applyQuizInput } from "./quiz-session.mjs";
const isPlaying = () =>
	sittingState.sitting?.phase === "question" ||
	sittingState.sitting?.phase === "verdict";
let leaveLink = null;
export function showLeaveDialog(link) {
	leaveLink = link;
	showDialog(LEAVE_DIALOG_ID, link);
}

export function bindQuizLeave(isMastheadLink) {
	document.addEventListener(
		"click",
		(event) => {
			const link = event.target.closest(LINK_WITH_ADDRESS);
			if (!(link && isPlaying()) || link.getAttribute("aria-current")) return;
			if (
				!(isMastheadLink(link) || isInSiteBar(link)) ||
				link.target === "_blank" ||
				event.ctrlKey ||
				event.metaKey ||
				event.shiftKey ||
				event.altKey
			)
				return;
			event.preventDefault();
			showLeaveDialog(link);
		},
		true,
	);
	readQuizElement(LEAVE_CONTROL).addEventListener("click", () => {
		const link = leaveLink;
		hideOpenDialog(false);
		if (link) applyQuizInput({ type: "leave", destination: link.href });
	});
}
