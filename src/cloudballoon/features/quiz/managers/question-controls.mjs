// Live choices retain the tag of their original sitting and question.
import { controls } from "../../../engine/sitting.mjs";
import {
	applyLiveCard,
	inputTag,
	list,
	shell,
	sittingState,
} from "./sitting-state.mjs";
import {
	$,
	$$,
	ANSWER,
	CHOICE,
	CHOICES,
	CONFIRM_TWO,
	CONFIRM_WORD,
	NEXT,
	NEXT_WORD,
	STEM,
	put,
	say,
	world,
} from "../../../adapters/core.mjs";
import { questionView } from "../question-view.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderChoiceFace } from "../../../../shared/controls/render-choice-face.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { land, setScore } from "../../flight/managers/score-flight.mjs";
import { drawTimer, runClock } from "./answer-timer.mjs";
export function drawPicks() {
	const { required, canConfirm, hasAllPicks, picksLeft } = controls(
		sittingState.sitting,
	);
	const confirm = $(CONFIRM_TWO, sittingState.liveCard);
	confirm.hidden = required === 1;
	confirm.setAttribute("aria-disabled", String(!canConfirm));
	// the action's own name says why it cannot be pressed yet: how many picks are still to make
	if (canConfirm) put($(CONFIRM_WORD, sittingState.liveCard), "common.confirm");
	else
		put($(CONFIRM_WORD, sittingState.liveCard), "question.confirmWaiting", {
			n: picksLeft,
		});
	for (const button of $$(CHOICE, sittingState.liveCard)) {
		const isPicked = sittingState.sitting.picks.includes(button.dataset.choice);
		button.dataset.state = isPicked ? "picked" : "rest";
		button.setAttribute("aria-checked", String(isPicked));
		// with every pick made, a choice not picked cannot be pressed: a third pick never replaces an earlier one
		const isCapped = hasAllPicks && !isPicked;
		button.disabled = isCapped;
		button.classList.toggle("is-capped", isCapped);
	}
}
export function activeQuestionView(question, verdict = null) {
	return questionView({
		question,
		order: sittingState.sitting.choiceOrders[question.id],
		services: sittingState.servicesInPlay,
		required: controls(sittingState.sitting).required,
		say,
		escape: formatHtmlText,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
		verdict,
	});
}
function drawQuestionCard({ question, position, roundLength, endsRound }) {
	applyLiveCard(shell.cloneNode(true));
	sittingState.liveCard.classList.add("is-current");
	sittingState.liveCard.dataset.question = question.id;
	const view = activeQuestionView(question);
	$(STEM, sittingState.liveCard).innerHTML = view.stem;
	const choices = $(CHOICES, sittingState.liveCard);
	choices.innerHTML = view.choices;
	choices.setAttribute("role", view.groupRole);
	const pickCount = $(".pick-count", sittingState.liveCard);
	pickCount.innerHTML = view.pickCount;
	pickCount.hidden = !view.pickCount;
	put($(".counter", sittingState.liveCard), "question.counter", {
		n: position,
		m: roundLength,
	});
	put(
		$(NEXT_WORD, sittingState.liveCard),
		endsRound ? "question.toEnd" : "question.next",
	);
	$(ANSWER, sittingState.liveCard).open = false;
	$(".static-answer", sittingState.liveCard).remove();
	$$("button", sittingState.liveCard).forEach((button) => {
		button.disabled = false;
	});
}
function bindQuestionInput(card, tag) {
	card.addEventListener("click", (event) => {
		const button = event.target.closest("button");
		if (!button) return;
		if (button.matches(CHOICE)) {
			const selection = getSelection();
			if (
				event.detail &&
				String(selection).length &&
				button.contains(selection.anchorNode)
			)
				return;
			dispatch({ ...tag, type: "pick", choice: button.dataset.choice });
		} else if (button.matches(CONFIRM_TWO))
			dispatch({ ...tag, type: "confirm" });
		else if (button.matches(NEXT)) dispatch({ ...tag, type: "next" });
	});
}
export function showQuestion(isQuiet) {
	const model = controls(sittingState.sitting);
	const tag = inputTag();
	drawQuestionCard(model);
	bindQuestionInput(sittingState.liveCard, tag);
	list.replaceChildren(sittingState.liveCard);
	world.dataset.state = "question";
	world.classList.remove("ending");
	drawPicks();
	drawTimer();
	setScore();
	if (!isQuiet) {
		land();
		window.scrollTo({ top: 0 });
		$(STEM, sittingState.liveCard).focus({ preventScroll: true });
	}
	if (!sittingState.isReviewClockHeld) runClock();
}

let dispatch;

export function connectQuestionInput(dispatchCallback) {
	dispatch = dispatchCallback;
}
