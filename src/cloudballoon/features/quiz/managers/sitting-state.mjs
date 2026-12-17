// The session owns the active sitting, its draw and current card.
import { start } from "../../../engine/sitting.mjs";
import { $, questionCards } from "../../../adapters/core.mjs";
import { bindWrappedSelection } from "../../../../shared/sources/bind-wrapped-selection.mjs";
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

export function applySitting(sitting) {
	sittingState.sitting = sitting;
}

export function applyLiveCard(card) {
	sittingState.liveCard = card;
}

export function applySittingRandom(random) {
	sittingState.random = random;
}

export function applyQuizParts(parts) {
	sittingState.activeParts = parts;
	sittingState.servicesInPlay = Object.assign(
		{},
		...parts.map((part) => part.services),
	);
}

export function withdrawQuizParts() {
	sittingState.activeParts = [];
}

export function stopSitting() {
	sittingState.sitting = null;
	sittingState.liveCard = null;
	withdrawQuizParts();
}

export function applyNextSittingId() {
	return ++sittingState.sittingNumber;
}

export function startReviewClockHold() {
	sittingState.isReviewClockHeld = true;
}

export function stopReviewClockHold() {
	sittingState.isReviewClockHeld = false;
}

export function startReviewSitting(options) {
	applySitting(start(options).state);
	sittingState.reviewSittingId = sittingState.sitting.sittingId;
}
