// The catalogue and answer histories stay available while area parts are unloaded.
import { $, $$, PARAM, RULES, params } from "../../../adapters/core.mjs";
import { SETUP_DIALOG } from "../consts/quiz-selectors.mjs";
import { paintQuizButtonsEnabled } from "../views/screen.mjs";
import { selectQuizTime, setup } from "../engine/answer-clock.mjs";
import {
	initializeQuizPreference,
	selectQuizLength,
} from "../engine/quiz-setup.mjs";
import { browserAnswers } from "../../../adapters/answer-history.mjs";
import {
	showNotice,
	showStorageUnavailable,
} from "../adapters/storage-notices.mjs";
export const visitSelection = { row: null };
const STORAGE_EVENT = "storage";
export let catalogue;
let preference;
export let historyManager;
export let rows;
export const findQuizRow = (id) =>
	rows.find((button) => button.dataset.area === id);
let defaultRow;

export function selectQuizRow(row) {
	visitSelection.row = row;
}

export const readQuizOffer = (total) =>
	setup({
		total,
		rules: RULES,
		preference: preference.length,
		seconds: preference.seconds,
	});

export function chooseQuizLength(total, length) {
	preference = selectQuizLength(preference, total, length, RULES);
}

export function chooseQuizTime(seconds) {
	preference = selectQuizTime(preference, seconds, RULES);
}

export function initializeQuizVisit(loaded, requestedLength) {
	catalogue = loaded;
	preference = initializeQuizPreference(RULES, requestedLength);
	historyManager = browserAnswers({
		catalogue,
		origin: window,
		notice: showNotice,
		unavailable: showStorageUnavailable,
	});
	paintQuizButtonsEnabled($$("button[disabled]"));
}
// A storage event can name a retired group whose answers belong to a different area.
function refreshHistory() {
	historyManager?.refresh();
}

export function bindQuizVisit() {
	rows = $$(".qz");
	defaultRow = findQuizRow($(SETUP_DIALOG).dataset.area) || rows[0];
	selectQuizRow(findQuizRow(params.get(PARAM.area)) || defaultRow);
	window.addEventListener(STORAGE_EVENT, refreshHistory);
}
