// Opening a link in another tab keeps this sitting available in its own tab.
import { sittingState } from "./sitting-state.mjs";
import { closeDialog, openDialog } from "./dialogs.mjs";
import { $ } from "../../../adapters/core.mjs";
import { A_HREF } from "../consts/quiz-selectors.mjs";
import { dispatch } from "./quiz-session.mjs";
const isPlaying = () =>
	sittingState.sitting?.phase === "question" ||
	sittingState.sitting?.phase === "verdict";
let leaveLink = null;
export function openLeave(link) {
	leaveLink = link;
	openDialog("d-leave", link);
}

export function bindQuizLeave() {
	document.addEventListener(
		"click",
		(event) => {
			const link = event.target.closest(A_HREF);
			if (!link || !isPlaying() || link.getAttribute("aria-current")) return;
			if (
				!link.closest(".masthead-small") ||
				link.target === "_blank" ||
				event.ctrlKey ||
				event.metaKey ||
				event.shiftKey ||
				event.altKey
			)
				return;
			event.preventDefault();
			openLeave(link);
		},
		true,
	);
	$('[data-do="leave"]').addEventListener("click", () => {
		const link = leaveLink;
		closeDialog(false);
		if (link) dispatch({ type: "leave", destination: link.href });
	});
}
