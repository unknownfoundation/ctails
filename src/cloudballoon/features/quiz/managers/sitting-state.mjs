// The session owns the active sitting, its draw and current card.
import { start } from "../engine/sitting.mjs";
import { $, questionCards } from "../../../adapters/core.mjs";
import { bindWrappedSelection } from "../../../../shared/sources/bind-wrapped-selection.mjs";
import {
	copyQuestionCard,
	paintQuestionList,
} from "../views/live-question.mjs";
export const sittingState = {
	sitting: null,
	liveCard: null,
	random: null,
	isReviewClockHeld: false,
	sittingNumber: 0,
	reviewSittingId: null,
};

export let list, shell;
let lastAcceptedParts = [];
let arePartsReady = false;

export const readActiveQuizParts = () =>
	arePartsReady ? lastAcceptedParts : [];
export const readServicesInPlay = () =>
	Object.assign({}, ...lastAcceptedParts.map((part) => part.services));
export const inputTag = () => ({
	sittingId: sittingState.sitting.sittingId,
	round: sittingState.sitting.round,
	id: sittingState.sitting.order[sittingState.sitting.index],
});
export function initializeQuestionList() {
	list = $(".questions");
	bindWrappedSelection(document, window, list);
	shell = copyQuestionCard(questionCards[0]);
	paintQuestionList(list);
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
	lastAcceptedParts = parts;
	arePartsReady = true;
}

export function withdrawQuizParts() {
	arePartsReady = false;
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
