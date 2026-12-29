// Setup keeps the loaded area parts tied to the current quiz request.
import { SECONDS_PER_MINUTE } from "../../../../shared/consts/time.mjs";
import { logError } from "../../../../shared/logger.mjs";
import { hasControlSelection } from "../../../../shared/sound/bind-press.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { readQuizElement } from "../../../adapters/page-elements.mjs";
import {
	formatWord,
	rules,
	writeWord,
} from "../../../adapters/script-words.mjs";
import { loadAreas } from "./load-areas.mjs";
import { readArea } from "../adapters/question-part-loader.mjs";
import {
	LENGTH_OPTIONS,
	QUIZ_ICONS,
	SETUP_DIALOG,
	SETUP_DIALOG_ID,
	START_CONTROL,
	TIME_OPTIONS,
} from "../consts/quiz-selectors.mjs";
import {
	countAvailableQuestions,
	listScopeAreas,
} from "../engine/quiz-availability.mjs";
import { isQuizLengthAvailable } from "../engine/quiz-setup.mjs";
import {
	paintSetupLoad,
	paintSetupOptions,
	paintSetupQuiz,
} from "../views/setup-options.mjs";
import { dialogState } from "./dialog-state.mjs";
import { showDialog } from "./dialogs.mjs";
import {
	applyQuizLength,
	applyQuizTime,
	quizCatalogue,
	readQuizOffer,
	rows,
	selectQuizRow,
	visitSelection,
} from "./quiz-visit.mjs";
import { applyQuizParts, clearQuizParts } from "./sitting-state.mjs";

let set;

let startButton;

let loadLine;

let requestNumber = 0;

export let capacity = 0;

let begin;

const formatDuration = (seconds) =>
	formatWord("setup.minutes", { n: seconds / SECONDS_PER_MINUTE });

const showSetupOptions = (total, offer) => {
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
	const times = rules.time.options.map((seconds) => ({
		value: seconds,
		label: formatDuration(seconds),
		checked: seconds === offer.seconds,
		disabled: false,
	}));
	paintSetupOptions(set, { lengths, times, formatWord });
};

const showLoadState = (state, { n: loadedCount, m: totalCount } = {}) => {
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
};

const selectSetRow = (button) => {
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
};

const showQuestionNotice = (retry) => {
	readPageNotices().show({
		owner: applyQuizSetRequest,
		words: formatWord("notice.questions"),
		label: "notice.questions",
		retry,
	});
};

export const showSetupLoadFailure = (button, { poolSize } = {}) => {
	showLoadState("failed");
	showQuestionNotice(() =>
		applyQuizSetRequest(button, { retry: true, poolSize }),
	);
};

export const listAreaIds = (id) => listScopeAreas(id, quizCatalogue.rows);

export const resolveQuestionCountForRow = (button) =>
	countAvailableQuestions(
		button.dataset.area,
		quizCatalogue.rows,
		(id) => quizCatalogue.areas[id],
	);

const loadQuizParts = async (ids, current, load) => {
	clearQuizParts();
	const parts = await loadAreas({ ids, current, load });
	if (!(parts && current())) return false;
	applyQuizParts(parts);
	return true;
};

export const loadSittingParts = async (button, onReady, retry = false) => {
	selectQuizRow(button);
	capacity = resolveQuestionCountForRow(button);
	const ticket = ++requestNumber;
	const isCurrent = () => ticket === requestNumber;
	const ids = listAreaIds(button.dataset.area);
	if (!retry) readPageNotices().withdraw(applyQuizSetRequest);
	try {
		if (!(await loadQuizParts(ids, isCurrent, (id) => readArea(id, retry))))
			return;
	} catch (error) {
		if (!isCurrent()) return;
		if (retry) throw error;
		logError(error);
		showQuestionNotice(() => loadSittingParts(button, onReady, true));
		return;
	}
	onReady();
};

export const applyQuizSetRequest = async (
	button,
	{ retry = false, poolSize = null, loadArea = readArea } = {},
) => {
	selectSetRow(button);
	capacity = poolSize ?? resolveQuestionCountForRow(button);
	if (!retry) readPageNotices().withdraw(applyQuizSetRequest);
	const ticket = ++requestNumber;
	const ids = listAreaIds(visitSelection.row.dataset.area);
	showSetupOptions(capacity, readQuizOffer(capacity));
	if (dialogState.dialog !== set)
		showDialog(SETUP_DIALOG_ID, visitSelection.row);
	const isCurrent = () =>
		dialogState.dialog === set && ticket === requestNumber;
	let loadedCount = 0;
	showLoadState("loading", { n: loadedCount, m: ids.length });
	try {
		const ready = await loadQuizParts(ids, isCurrent, async (id) => {
			const part = await loadArea(id, retry);
			if (isCurrent() && ++loadedCount < ids.length)
				showLoadState("loading", { n: loadedCount, m: ids.length });
			return part;
		});
		if (ready) showLoadState("ready");
	} catch (error) {
		if (isCurrent()) {
			if (retry) {
				showLoadState("failed");
				throw error;
			}
			logError(error);
			showSetupLoadFailure(button, { poolSize });
		}
	}
};

const bindQuizRow = (button) => {
	button.addEventListener("click", (event) => {
		if (event.detail && hasControlSelection(button)) return;
		return applyQuizSetRequest(button).catch((error) => {
			logError(error);
			showSetupLoadFailure(button);
		});
	});
};

export const stopSetupRequests = () => {
	requestNumber++;
	readPageNotices().withdraw(applyQuizSetRequest);
};

export const bindQuizSetupControls = (beginCallback) => {
	begin = beginCallback;
	set = readQuizElement(SETUP_DIALOG);
	startButton = readQuizElement(START_CONTROL, set);
	loadLine = readQuizElement(".set-load", set);
	readQuizElement(LENGTH_OPTIONS, set).addEventListener("change", (event) => {
		applyQuizLength(capacity, Number(event.target.value));
	});
	readQuizElement(TIME_OPTIONS, set).addEventListener("change", (event) => {
		applyQuizTime(Number(event.target.value));
	});
	for (const button of rows) bindQuizRow(button);
	startButton.addEventListener("click", () => begin());
};
