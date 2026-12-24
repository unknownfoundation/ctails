// The session owns the active sitting, its draw and current card.
import { bindWrappedSelection } from "../../../../shared/sources/bind-wrapped-selection.mjs";
import {
	questionCards,
	readQuizElement,
} from "../../../adapters/page-elements.mjs";
import { buildQuestionCardCopy } from "../adapters/quiz-elements.mjs";
import { buildSittingOpening } from "../engine/sitting.mjs";
import { paintQuestionList } from "../views/live-question.mjs";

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

export const hasActiveSitting = () => Boolean(sittingState.sitting);

export const isReviewClockHeld = () => Boolean(sittingState.isReviewClockHeld);

export const readActiveQuizParts = () =>
	arePartsReady ? lastAcceptedParts : [];

export const readServicesInPlay = () =>
	Object.assign({}, ...lastAcceptedParts.map((part) => part.services));

export const buildInputTag = () => ({
	sittingId: sittingState.sitting.sittingId,
	round: sittingState.sitting.round,
	id: sittingState.sitting.order[sittingState.sitting.index],
});

export const bindQuestionList = () => {
	list = readQuizElement(".questions");
	bindWrappedSelection(document, window, list);
	shell = buildQuestionCardCopy(questionCards[0]);
	paintQuestionList(list);
};

export const applySitting = (sitting) => {
	sittingState.sitting = sitting;
};

export const applyLiveCard = (card) => {
	sittingState.liveCard = card;
};

export const applySittingRandom = (random) => {
	sittingState.random = random;
};

export const applyQuizParts = (parts) => {
	lastAcceptedParts = parts;
	arePartsReady = true;
};

export const clearQuizParts = () => {
	arePartsReady = false;
};

export const stopSitting = () => {
	sittingState.sitting = null;
	sittingState.liveCard = null;
	clearQuizParts();
};

export const applyNextSittingId = () => {
	return ++sittingState.sittingNumber;
};

export const startReviewClockHold = () => {
	sittingState.isReviewClockHeld = true;
};

export const stopReviewClockHold = () => {
	sittingState.isReviewClockHeld = false;
};

export const startReviewSitting = (options) => {
	applySitting(buildSittingOpening(options).state);
	sittingState.reviewSittingId = sittingState.sitting.sittingId;
};
