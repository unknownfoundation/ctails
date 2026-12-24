// Live choices retain the tag of their original sitting and question.
import { controls } from "../engine/sitting.mjs";
import {
	applyLiveCard,
	inputTag,
	list,
	readServicesInPlay,
	shell,
	sittingState,
} from "./sitting-state.mjs";
import { $, put, say, world } from "../../../adapters/core.mjs";
import { CHOICE, CONFIRM_TWO, NEXT, STEM } from "../consts/quiz-selectors.mjs";
import { questionView } from "./question-presentation.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderChoiceFace } from "../../../../shared/controls/render-choice-face.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { flight, publishScore } from "./quiz-flight.mjs";
import { drawTimer, runClock } from "./answer-timer.mjs";
import {
	copyQuestionCard,
	paintPicks,
	paintQuestionCard,
	paintQuestionList,
} from "../views/live-question.mjs";
import { paintScreen } from "../views/screen.mjs";
export function drawPicks() {
	const { question, required, canConfirm, hasAllPicks, picksLeft } = controls(
		sittingState.sitting,
	);
	const choices = new Map(
		question.choices.map(({ id }) => {
			const isPicked = sittingState.sitting.picks.includes(id);
			return [id, { isPicked, isCapped: hasAllPicks && !isPicked }];
		}),
	);
	paintPicks(
		sittingState.liveCard,
		{
			confirmHidden: required === 1,
			canConfirm,
			picksLeft,
			choices,
			word: canConfirm ? "common.confirm" : "question.confirmWaiting",
		},
		put,
	);
}
export function activeQuestionView(question, verdict = null) {
	return questionView({
		question,
		order: sittingState.sitting.choiceOrders[question.id],
		services: readServicesInPlay(),
		required: controls(sittingState.sitting).required,
		say,
		escape: formatHtmlText,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
		verdict,
	});
}
function drawQuestionCard({ question, position, roundLength, endsRound }) {
	applyLiveCard(copyQuestionCard(shell));
	paintQuestionCard(
		sittingState.liveCard,
		{
			id: question.id,
			view: activeQuestionView(question),
			counter: { n: position, m: roundLength },
			nextWord: endsRound ? "question.toEnd" : "question.next",
		},
		put,
	);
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
	paintQuestionList(list, sittingState.liveCard);
	paintScreen(world, "question");
	flight.clearEnding();
	drawPicks();
	drawTimer();
	publishScore();
	if (!isQuiet) {
		flight.land();
		window.scrollTo({ top: 0 });
		$(STEM, sittingState.liveCard).focus({ preventScroll: true });
	}
	if (!sittingState.isReviewClockHeld) runClock();
}

let dispatch;

export function connectQuestionInput(dispatchCallback) {
	dispatch = dispatchCallback;
}
