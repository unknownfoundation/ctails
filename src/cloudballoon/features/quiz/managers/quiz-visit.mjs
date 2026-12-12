// The catalogue and answer histories stay available while area parts are unloaded.
import {
	$,
	$$,
	SETUP_DIALOG,
	PARAM,
	RULES,
	params,
} from "../../../adapters/core.mjs";
import { lengthPreference } from "../../../engine/answer-clock.mjs";
import { browserAnswers } from "../../../adapters/answer-history.mjs";
import {
	showNotice,
	showStorageUnavailable,
} from "../../../adapters/storage-notices.mjs";
export const visitSelection = { row: null };
const STORAGE_EVENT = "storage";
export let catalogue;
export let preference;
export let historyManager;
export let rows;
export const findQuizRow = (id) =>
	rows.find((button) => button.dataset.area === id);
let defaultRow;

export function selectQuizRow(row) {
	visitSelection.row = row;
}

export function initializeQuizVisit(loaded, requestedLength) {
	catalogue = loaded;
	preference = lengthPreference(RULES, requestedLength);
	historyManager = browserAnswers({
		catalogue,
		origin: window,
		notice: showNotice,
		unavailable: showStorageUnavailable,
	});
	$$("button[disabled]").forEach((button) => {
		button.disabled = false;
	});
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
