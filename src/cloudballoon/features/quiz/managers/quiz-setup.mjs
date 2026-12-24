// Setup owns the visit's length preference and the currently requested area parts.
import {
	findElement,
	rules,
	writeWord,
	formatWord,
} from "../../../adapters/core.mjs";
import {
	LENGTH_CHOICES,
	QUIZ_ICONS,
	TIME_CHOICES,
	SETUP_DIALOG,
} from "../consts/quiz-selectors.mjs";
import {
	visitSelection,
	catalogue,
	applyQuizLength,
	applyQuizTime,
	readQuizOffer,
	rows,
	selectQuizRow,
} from "./quiz-visit.mjs";
import { countAvailableQuestions } from "../engine/quiz-availability.mjs";
import { SECONDS_PER_MINUTE } from "../../../../shared/controls/clock-figure.mjs";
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
export const listAreaIds = (id) =>
	id === "all" ? catalogue.rows.filter((area) => area !== "all") : [id];
export let capacity = 0;
export const countQuestionsForRow = (button) =>
	countAvailableQuestions(
		button.dataset.area,
		catalogue.rows,
		(id) => catalogue.areas[id],
	);
const formatDuration = (seconds) =>
	formatWord("setup.minutes", { n: seconds / SECONDS_PER_MINUTE });
function drawSet(total, offer) {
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
	const status = findElement('span[role="status"]', loadLine);
	const statusKey =
		state === "loading"
			? totalCount > 1
				? "setup.loadingAll"
				: "setup.loading"
			: null;
	paintSetupLoad(
		startButton,
		status,
		{
			isReady: state === "ready",
			word: statusKey,
			n: loadedCount,
			m: totalCount,
		},
		writeWord,
	);
}
export function selectSetRow(button) {
	selectQuizRow(button);
	const row = visitSelection.row;
	const name = findElement(".qz-name", row);
	paintSetupQuiz(set, {
		area: row.dataset.area,
		name: name.textContent,
		marks: ["data-field", "data-label"].map((mark) => [
			mark,
			name.getAttribute(mark),
		]),
		icons: findElement(QUIZ_ICONS, row).innerHTML,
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
	drawSet(capacity, readQuizOffer(capacity));
	if (dialogState.dialog !== set) showDialog("d-set", visitSelection.row);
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
		if (!parts || !isCurrent()) return;
		applyQuizParts(parts);
		showLoadState("ready");
	} catch (error) {
		if (isCurrent()) {
			showLoadState("failed");
			if (retry) throw error;
			console.error(error);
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
	set = findElement(SETUP_DIALOG);
	startButton = findElement('[data-do="start"]', set);
	loadLine = findElement(".set-load", set);
	findElement(LENGTH_CHOICES, set).addEventListener("change", (event) => {
		applyQuizLength(capacity, Number(event.target.value));
	});
	findElement(TIME_CHOICES, set).addEventListener("change", (event) => {
		applyQuizTime(Number(event.target.value));
	});
	rows.forEach((button) => {
		button.addEventListener("click", (event) => {
			if (
				event.detail &&
				String(getSelection()).length &&
				button.contains(getSelection().anchorNode)
			)
				return;
			if (catalogue) loadQuizSet(button);
			else if (dialogState.dialog !== set) {
				selectSetRow(button);
				showDialog("d-set", button);
				showLoadState("failed");
				showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
			}
		});
	});
	startButton.addEventListener("click", () => begin());
}
