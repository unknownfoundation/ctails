// The catalogue and answer histories stay available while area parts are unloaded.
import {
	readQuizElement,
	listQuizElements,
	reviewParameters,
	rules,
	parameters,
} from "../../../adapters/core.mjs";
import { SETUP_DIALOG } from "../consts/quiz-selectors.mjs";
import { paintQuizButtonsEnabled } from "../views/screen.mjs";
import { selectQuizTime, buildClockSetup } from "../engine/answer-clock.mjs";
import {
	buildQuizPreference,
	selectQuizLength,
} from "../engine/quiz-setup.mjs";
import { buildBrowserAnswerHistory } from "../../../adapters/answer-history.mjs";
import {
	showNotice,
	showStorageUnavailable,
} from "../adapters/storage-notices.mjs";
export const visitSelection = { row: null };
const STORAGE_EVENT = "storage";
export let quizCatalogue;
let preference;
export let answerHistory;
export let rows;
export const findQuizRow = (id) =>
	rows.find((button) => button.dataset.area === id);
let defaultRow;

export function selectQuizRow(row) {
	visitSelection.row = row;
}

export const readQuizOffer = (total) =>
	buildClockSetup({
		total,
		rules: rules,
		preference: preference.length,
		seconds: preference.seconds,
	});

export function applyQuizLength(total, length) {
	preference = selectQuizLength({ preference, total, length, rules });
}

export function applyQuizTime(seconds) {
	preference = selectQuizTime(preference, seconds, rules);
}

export function startQuizVisit(loaded, requestedLength) {
	quizCatalogue = loaded;
	preference = buildQuizPreference(rules, requestedLength);
	answerHistory = buildBrowserAnswerHistory({
		catalogue: quizCatalogue,
		origin: window,
		notice: showNotice,
		unavailable: showStorageUnavailable,
	});
	paintQuizButtonsEnabled(listQuizElements("button[disabled]"));
}
// A storage event can name a retired group whose answers belong to a different area.
function onAnswerHistoryStorage() {
	answerHistory?.loadPreviousProgress();
}

export function bindQuizVisit() {
	rows = listQuizElements(".quiz-row");
	defaultRow =
		findQuizRow(readQuizElement(SETUP_DIALOG).dataset.area) || rows[0];
	selectQuizRow(
		findQuizRow(parameters.get(reviewParameters.area)) || defaultRow,
	);
	window.addEventListener(STORAGE_EVENT, onAnswerHistoryStorage);
}
