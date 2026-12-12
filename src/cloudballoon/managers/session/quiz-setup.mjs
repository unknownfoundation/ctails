// Setup owns the visit's length preference and the currently requested area parts.
import {
	$,
	SETUP_DIALOG,
	LENGTH_CHOICES,
	QUIZ_ICONS,
	RULES,
	TIME_CHOICES,
	put,
	say,
} from "../../adapters/core.mjs";
import { visitSelection, catalogue, preference, rows } from "./quiz-visit.mjs";
import { countAvailableQuestions } from "../../engine/quiz-availability.mjs";
import { SECONDS_PER_MINUTE } from "../../../../src/shared/lib/clock-figure.mjs";
import { canSelectQuizLength } from "../../engine/quiz-setup.mjs";
import { copyQuizName, renderRadios } from "../../views/quiz/setup-options.mjs";
import { MS_PER_SECOND } from "../../engine/answer-clock.mjs";
import { pageNotices } from "../../../shared/interaction/page-notices.mjs";
import { sittingState } from "./sitting-state.mjs";
import { dialogState } from "./dialog-state.mjs";
import { openDialog } from "./dialogs.mjs";
import { loadAreas } from "../../adapters/load-areas.mjs";
import { readArea } from "../../adapters/question-part-loader.mjs";
export let set;
let startButton;
let loadLine;
let requestNumber = 0;
const REVIEW_LOADING_AREAS = 3;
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
	const choices = $(LENGTH_CHOICES, set);
	const isShort = !canSelectQuizLength(RULES.length[0], total, RULES);
	choices.closest("fieldset").hidden = isShort;
	choices.innerHTML = isShort
		? ""
		: renderRadios(
				"len",
				RULES.length.map((size) => ({
					value: size,
					label: size,
					checked:
						size === offer.length && canSelectQuizLength(size, total, RULES),
					disabled: !canSelectQuizLength(size, total, RULES),
				})),
				say,
			);
	$(TIME_CHOICES, set).innerHTML = renderRadios(
		"time",
		RULES.time.choices.map((seconds) => ({
			value: seconds,
			label: formatDuration(seconds),
			checked: seconds * MS_PER_SECOND === offer.durationMs,
			disabled: false,
		})),
		say,
	);
}

export function showLoadState(state, { n, m } = {}) {
	const status = $('span[role="status"]', loadLine);
	const statusKey =
		state === "loading" ? (m > 1 ? "setup.loadingAll" : "setup.loading") : null;
	startButton.disabled = state !== "ready";
	if (statusKey) put(status, statusKey, { n, m });
	else {
		status.textContent = "";
		status.removeAttribute("data-label");
		status.removeAttribute("data-label-fill");
	}
}
export function selectSetRow(button) {
	visitSelection.row = button;
	set.dataset.area = visitSelection.row.dataset.area;
	copyQuizName($(".set-name", set), $(".qz-name", visitSelection.row));
	$(QUIZ_ICONS, set).innerHTML = $(QUIZ_ICONS, visitSelection.row).innerHTML;
}
export async function openSet(
	button,
	{ retry = false, onReady, preview, poolSize = null } = {},
) {
	selectSetRow(button);
	capacity = poolSize ?? poolSizeFor(button);
	if (!retry) pageNotices.withdraw(openSet);
	const ticket = ++requestNumber;
	const ids = getAreaIds(visitSelection.row.dataset.area);
	sittingState.activeParts = [];
	drawSet(capacity, preference.open(capacity));
	if (dialogState.dialog !== set) openDialog("d-set", visitSelection.row);
	const isCurrent = () =>
		dialogState.dialog === set && ticket === requestNumber;
	let loadedCount = 0;
	showLoadState("loading", { n: loadedCount, m: ids.length });
	const retryLoad = () => openSet(button, { retry: true, onReady, poolSize });
	if (preview) {
		showLoadState(preview, {
			n: Math.min(REVIEW_LOADING_AREAS, ids.length),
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
		sittingState.activeParts = parts;
		sittingState.servicesInPlay = Object.assign(
			{},
			...parts.map((part) => part.services),
		);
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
	pageNotices.show({
		owner,
		words: say("notice.questions"),
		label: "notice.questions",
		retry,
	});
}

export function withdrawSetupRequests() {
	requestNumber++;
	pageNotices.withdraw(openSet);
	pageNotices.withdraw(startVisit);
}

let begin, startVisit;

export function bindQuizSetupControls(beginCallback, startVisitCallback) {
	begin = beginCallback;
	startVisit = startVisitCallback;
	set = $(SETUP_DIALOG);
	startButton = $('[data-do="start"]', set);
	loadLine = $(".set-load", set);
	$(LENGTH_CHOICES, set).addEventListener("change", (event) => {
		preference.select(capacity, Number(event.target.value));
	});
	$(TIME_CHOICES, set).addEventListener("change", (event) => {
		preference.selectTime(Number(event.target.value));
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
