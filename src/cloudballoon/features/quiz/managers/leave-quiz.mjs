// Opening a link in another tab keeps this sitting available in its own tab.

import { isInSiteBar } from "../../../../shared/navigation/bind-site-bar.mjs";
import { readQuizElement } from "../../../adapters/page-elements.mjs";
import { isPlainClick } from "../../../adapters/address.mjs";
import {
	LEAVE_CONTROL,
	LEAVE_DIALOG_ID,
	LINK_WITH_ADDRESS,
} from "../consts/quiz-selectors.mjs";
import { QUESTION_PHASE, VERDICT_PHASE } from "../consts/sitting-phase.mjs";
import { hideOpenDialog, showDialog } from "./dialogs.mjs";
import { applyQuizInput } from "./quiz-session.mjs";
import { sittingState } from "./sitting-state.mjs";

let leaveLink = null;

const isPlaying = () =>
	sittingState.sitting?.phase === QUESTION_PHASE ||
	sittingState.sitting?.phase === VERDICT_PHASE;

export const showLeaveDialog = (link) => {
	leaveLink = link;
	showDialog(LEAVE_DIALOG_ID, link);
};

export const bindQuizLeave = (isMastheadLink) => {
	document.addEventListener(
		"click",
		(event) => {
			const link = event.target.closest(LINK_WITH_ADDRESS);
			if (!(link && isPlaying()) || link.getAttribute("aria-current")) return;
			if (
				!(isMastheadLink(link) || isInSiteBar(link)) ||
				link.target === "_blank" ||
				!isPlainClick(event)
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
		applyQuizInput({ type: "leave", destination: link.href });
	});
};
