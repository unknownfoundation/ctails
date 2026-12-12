// The session owns the active sitting, its draw and current card.
import { $, questionCards } from "../../adapters/core.mjs";
import { bindWrappedSelection } from "../../../shared/interaction/wrapped-selection.mjs";
export const sittingState = {
	sitting: null,
	liveCard: null,
	random: null,
	servicesInPlay: {},
	activeParts: [],
	isReviewClockHeld: false,
	sittingNumber: 0,
	reviewSittingId: null,
};

export let list, shell;
export const inputTag = () => ({
	sittingId: sittingState.sitting.sittingId,
	round: sittingState.sitting.round,
	id: sittingState.sitting.order[sittingState.sitting.index],
});
export function initializeQuestionList() {
	list = $(".questions");
	bindWrappedSelection(document, window, list);
	shell = questionCards[0].cloneNode(true);
	list.replaceChildren();
}
