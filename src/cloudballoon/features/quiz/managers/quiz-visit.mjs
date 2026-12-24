// The catalogue and answer histories stay available while area parts are unloaded.

import { parameters, reviewParameters } from "../../../adapters/address.mjs";
import { buildBrowserAnswerHistory } from "../../../adapters/answer-history.mjs";
import {
	listQuizElements,
	readQuizElement,
} from "../../../adapters/page-elements.mjs";
import { rules } from "../../../adapters/script-words.mjs";
import { QUIZ_ROW_CLASS, SETUP_DIALOG } from "../consts/quiz-selectors.mjs";
import { selectQuizTime } from "../engine/answer-clock.mjs";
import {
	buildClockSetup,
	buildQuizPreference,
	selectQuizLength,
} from "../engine/quiz-setup.mjs";
import { paintQuizButtonsEnabled } from "../views/screen.mjs";
import {
	showLostAnswersNotice,
	showStorageUnavailableNotice,
} from "./storage-notices.mjs";

export const visitSelection = { row: null };

const STORAGE_EVENT = "storage";

export let quizCatalogue;

let preference;

export let answerHistory;

export let rows;

let defaultRow;

// A storage event can name a retired group whose answers belong to a different area.
const onAnswerHistoryStorage = () => {
	answerHistory?.loadPreviousProgress();
};

export const findQuizRow = (id) =>
	rows.find((button) => button.dataset.area === id);

export const selectQuizRow = (row) => {
	visitSelection.row = row;
};

export const readQuizOffer = (total) =>
	buildClockSetup({
		total,
		rules: rules,
		preference: preference.length,
		seconds: preference.seconds,
	});

export const applyQuizLength = (total, length) => {
	preference = selectQuizLength({ preference, total, length, rules });
};

export const applyQuizTime = (seconds) => {
	preference = selectQuizTime(preference, seconds, rules);
};

export const startQuizVisit = (loaded, requestedLength) => {
	quizCatalogue = loaded;
	preference = buildQuizPreference(rules, requestedLength);
	answerHistory = buildBrowserAnswerHistory({
		catalogue: quizCatalogue,
		origin: window,
		notice: showLostAnswersNotice,
		unavailable: showStorageUnavailableNotice,
	});
	paintQuizButtonsEnabled(listQuizElements("button[disabled]"));
};

export const bindQuizVisit = () => {
	rows = listQuizElements(`.${QUIZ_ROW_CLASS}`);
	defaultRow = findQuizRow(readQuizElement(SETUP_DIALOG).dataset.area);
	selectQuizRow(
		findQuizRow(parameters.get(reviewParameters.area)) || defaultRow,
	);
	window.addEventListener(STORAGE_EVENT, onAnswerHistoryStorage);
};
