// Setup owns the visit's length preference and the currently requested area parts.
import { $, RULES, put, say } from "../../../adapters/core.mjs";
import {
	LENGTH_CHOICES,
	QUIZ_ICONS,
	TIME_CHOICES,
	SETUP_DIALOG,
} from "../consts/quiz-selectors.mjs";
import {
	visitSelection,
	catalogue,
	chooseQuizLength,
	chooseQuizTime,
	readQuizOffer,
	rows,
	selectQuizRow,
} from "./quiz-visit.mjs";
import { countAvailableQuestions } from "../engine/quiz-availability.mjs";
import { SECONDS_PER_MINUTE } from "../../../../shared/controls/clock-figure.mjs";
import { canSelectQuizLength } from "../engine/quiz-setup.mjs";
import {
	paintSetupLoad,
	paintSetupOptions,
	paintSetupQuiz,
} from "../views/setup-options.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { applyQuizParts, withdrawQuizParts } from "./sitting-state.mjs";
import { dialogState } from "./dialog-state.mjs";
import { openDialog } from "./dialogs.mjs";
import { loadAreas } from "../adapters/load-areas.mjs";
import { readArea } from "../adapters/question-part-loader.mjs";
export let set;
let startButton;
let loadLine;
let requestNumber = 0;
export const getAreaIds = (id) =>
	id === "all" ? catalogue.rows.filter((area) => area !== "all") : [id];
export let capacity = 0;
export const poolSizeFor = (button) =>
	countAvailableQuestions(
		button.dataset.area,
		catalogue.rows,
		(id) => catalogue.areas[id],
	);
const formatDuration = (seconds) =>
	say("setup.minutes", { n: seconds / SECONDS_PER_MINUTE });
function drawSet(total, offer) {
	const isShort = !canSelectQuizLength(RULES.length[0], total, RULES);
	const lengths = isShort
		? []
		: RULES.length.map((size) => {
				const isAvailable = canSelectQuizLength(size, total, RULES);
				return {
					value: size,
					label: size,
					checked: size === offer.length && isAvailable,
					disabled: !isAvailable,
				};
			});
	const times = RULES.time.choices.map((seconds) => ({
		value: seconds,
		label: formatDuration(seconds),
		checked: seconds * MILLISECONDS_PER_SECOND === offer.durationMs,
		disabled: false,
	}));
	paintSetupOptions(set, { lengths, times, say });
}

export function showLoadState(state, { n, m } = {}) {
	const status = $('span[role="status"]', loadLine);
	const statusKey =
		state === "loading" ? (m > 1 ? "setup.loadingAll" : "setup.loading") : null;
	paintSetupLoad(
		startButton,
		status,
		{ isReady: state === "ready", word: statusKey, n, m },
		put,
	);
}
export function selectSetRow(button) {
	selectQuizRow(button);
	const row = visitSelection.row;
	const name = $(".qz-name", row);
	paintSetupQuiz(set, {
		area: row.dataset.area,
		name: name.textContent,
		marks: ["data-field", "data-label"].map((mark) => [
			mark,
			name.getAttribute(mark),
		]),
		icons: $(QUIZ_ICONS, row).innerHTML,
	});
}
export async function openSet(
	button,
	{ retry = false, onReady, preview, poolSize = null } = {},
) {
	selectSetRow(button);
	capacity = poolSize ?? poolSizeFor(button);
	if (!retry) readPageNotices().withdraw(openSet);
	const ticket = ++requestNumber;
	const ids = getAreaIds(visitSelection.row.dataset.area);
	withdrawQuizParts();
	drawSet(capacity, readQuizOffer(capacity));
	if (dialogState.dialog !== set) openDialog("d-set", visitSelection.row);
	const isCurrent = () =>
		dialogState.dialog === set && ticket === requestNumber;
	let loadedCount = 0;
	showLoadState("loading", { n: loadedCount, m: ids.length });
	const retryLoad = () => openSet(button, { retry: true, onReady, poolSize });
	if (preview) {
		showLoadState(preview, {
			n: Math.min(REVIEW_ADDRESS.loadingAreas, ids.length),
			m: ids.length,
		});
		if (preview === "failed") showQuestionLoadFailure(openSet, retryLoad);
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
			showQuestionLoadFailure(openSet, retryLoad);
		}
		return;
	}
	if (onReady) onReady();
}

export function showQuestionLoadFailure(owner, retry) {
	readPageNotices().show({
		owner,
		words: say("notice.questions"),
		label: "notice.questions",
		retry,
	});
}

export function withdrawSetupRequests() {
	requestNumber++;
	readPageNotices().withdraw(openSet);
	readPageNotices().withdraw(startVisit);
}

let begin, startVisit;

export function bindQuizSetupControls(beginCallback, startVisitCallback) {
	begin = beginCallback;
	startVisit = startVisitCallback;
	set = $(SETUP_DIALOG);
	startButton = $('[data-do="start"]', set);
	loadLine = $(".set-load", set);
	$(LENGTH_CHOICES, set).addEventListener("change", (event) => {
		chooseQuizLength(capacity, Number(event.target.value));
	});
	$(TIME_CHOICES, set).addEventListener("change", (event) => {
		chooseQuizTime(Number(event.target.value));
	});
	rows.forEach((button) => {
		button.addEventListener("click", (event) => {
			if (
				event.detail &&
				String(getSelection()).length &&
				button.contains(getSelection().anchorNode)
			)
				return;
			if (catalogue) openSet(button);
			else if (dialogState.dialog !== set) {
				selectSetRow(button);
				openDialog("d-set", button);
				showLoadState("failed");
				showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
			}
		});
	});
	startButton.addEventListener("click", () => begin());
}
