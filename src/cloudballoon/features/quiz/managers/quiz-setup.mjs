// Setup keeps the loaded area parts tied to the current quiz request.
import { logError } from "../../../../shared/logger.mjs";
import {
	readQuizElement,
	rules,
	writeWord,
	formatWord,
} from "../../../adapters/core.mjs";
import {
	LENGTH_CHOICES,
	QUIZ_ICONS,
	TIME_CHOICES,
	SETUP_DIALOG,
	SETUP_DIALOG_ID,
	START_CONTROL,
} from "../consts/quiz-selectors.mjs";
import {
	visitSelection,
	quizCatalogue,
	applyQuizLength,
	applyQuizTime,
	readQuizOffer,
	rows,
	selectQuizRow,
} from "./quiz-visit.mjs";
import {
	countAvailableQuestions,
	listScopeAreas,
} from "../engine/quiz-availability.mjs";
import { SECONDS_PER_MINUTE } from "../../../../shared/consts/time.mjs";
import { isQuizLengthAvailable } from "../engine/quiz-setup.mjs";
import {
	paintSetupLoad,
	paintSetupOptions,
	paintSetupQuiz,
} from "../views/setup-options.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { applyQuizParts, clearQuizParts } from "./sitting-state.mjs";
import { dialogState } from "./dialog-state.mjs";
import { showDialog } from "./dialogs.mjs";
import { loadAreas } from "../adapters/load-areas.mjs";
import { readArea } from "../adapters/question-part-loader.mjs";
export let set;
let startButton;
let loadLine;
let requestNumber = 0;
export const listAreaIds = (id) => listScopeAreas(id, quizCatalogue.rows);
export let capacity = 0;
export const countQuestionsForRow = (button) =>
	countAvailableQuestions(
		button.dataset.area,
		quizCatalogue.rows,
		(id) => quizCatalogue.areas[id],
	);
const formatDuration = (seconds) =>
	formatWord("setup.minutes", { n: seconds / SECONDS_PER_MINUTE });
function showSetupOptions(total, offer) {
	const isShort = !isQuizLengthAvailable(rules.length[0], total, rules);
	const lengths = isShort
		? []
		: rules.length.map((size) => {
				const isAvailable = isQuizLengthAvailable(size, total, rules);
				return {
					value: size,
					label: size,
					checked: size === offer.length && isAvailable,
					disabled: !isAvailable,
				};
			});
	const times = rules.time.choices.map((seconds) => ({
		value: seconds,
		label: formatDuration(seconds),
		checked: seconds * MILLISECONDS_PER_SECOND === offer.durationMs,
		disabled: false,
	}));
	paintSetupOptions(set, { lengths, times, formatWord });
}

export function showLoadState(state, { n: loadedCount, m: totalCount } = {}) {
	const status = readQuizElement('span[role="status"]', loadLine);
	let statusKey;
	if (state === "loading") {
		if (totalCount > 1) {
			statusKey = "setup.loadingAll";
		} else {
			statusKey = "setup.loading";
		}
	} else {
		statusKey = null;
	}
	paintSetupLoad({
		start: startButton,
		status,
		load: {
			isReady: state === "ready",
			word: statusKey,
			n: loadedCount,
			m: totalCount,
		},
		writeWord,
	});
}
export function selectSetRow(button) {
	selectQuizRow(button);
	const row = visitSelection.row;
	const name = readQuizElement(".quiz-name", row);
	paintSetupQuiz(set, {
		area: row.dataset.area,
		name: name.textContent,
		marks: ["data-field", "data-label"].map((mark) => [
			mark,
			name.getAttribute(mark),
		]),
		icons: readQuizElement(QUIZ_ICONS, row).innerHTML,
	});
}
export async function loadQuizSet(
	button,
	{ retry = false, onReady, preview, poolSize = null } = {},
) {
	selectSetRow(button);
	capacity = poolSize ?? countQuestionsForRow(button);
	if (!retry) readPageNotices().withdraw(loadQuizSet);
	const ticket = ++requestNumber;
	const ids = listAreaIds(visitSelection.row.dataset.area);
	clearQuizParts();
	showSetupOptions(capacity, readQuizOffer(capacity));
	if (dialogState.dialog !== set)
		showDialog(SETUP_DIALOG_ID, visitSelection.row);
	const isCurrent = () =>
		dialogState.dialog === set && ticket === requestNumber;
	let loadedCount = 0;
	showLoadState("loading", { n: loadedCount, m: ids.length });
	const loadAgain = () =>
		loadQuizSet(button, { retry: true, onReady, poolSize });
	if (preview) {
		showLoadState(preview, {
			n: Math.min(REVIEW_ADDRESS.loadingAreasCount, ids.length),
			m: ids.length,
		});
		if (preview === "failed") showQuestionLoadFailure(loadQuizSet, loadAgain);
		return;
	}
	try {
		const parts = await loadAreas({
			ids,
			current: isCurrent,
			load: async (id) => {
				const part = await readArea(id, retry);
				if (isCurrent() && ++loadedCount < ids.length)
					showLoadState("loading", { n: loadedCount, m: ids.length });
				return part;
			},
		});
		if (!(parts && isCurrent())) return;
		applyQuizParts(parts);
		showLoadState("ready");
	} catch (error) {
		if (isCurrent()) {
			showLoadState("failed");
			if (retry) throw error;
			logError(error);
			showQuestionLoadFailure(loadQuizSet, loadAgain);
		}
		return;
	}
	if (onReady) onReady();
}

export function showQuestionLoadFailure(owner, retry) {
	readPageNotices().show({
		owner,
		words: formatWord("notice.questions"),
		label: "notice.questions",
		retry,
	});
}

export function stopSetupRequests() {
	requestNumber++;
	readPageNotices().withdraw(loadQuizSet);
	readPageNotices().withdraw(startVisit);
}

let begin, startVisit;

export function bindQuizSetupControls(beginCallback, startVisitCallback) {
	begin = beginCallback;
	startVisit = startVisitCallback;
	set = readQuizElement(SETUP_DIALOG);
	startButton = readQuizElement(START_CONTROL, set);
	loadLine = readQuizElement(".set-load", set);
	readQuizElement(LENGTH_CHOICES, set).addEventListener("change", (event) => {
		applyQuizLength(capacity, Number(event.target.value));
	});
	readQuizElement(TIME_CHOICES, set).addEventListener("change", (event) => {
		applyQuizTime(Number(event.target.value));
	});
	function bindQuizRow(button) {
		button.addEventListener("click", (event) => {
			if (
				event.detail &&
				String(getSelection()).length &&
				button.contains(getSelection().anchorNode)
			)
				return;
			if (quizCatalogue) loadQuizSet(button);
			else if (dialogState.dialog !== set) {
				selectSetRow(button);
				showDialog(SETUP_DIALOG_ID, button);
				showLoadState("failed");
				showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
			}
		});
	}
	for (const button of rows) bindQuizRow(button);
	startButton.addEventListener("click", () => begin());
}
