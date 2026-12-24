// Live choices retain the tag of their original sitting and question.
import { buildQuestionControls } from "../engine/sitting.mjs";
import {
	applyLiveCard,
	buildInputTag,
	list,
	readServicesInPlay,
	shell,
	sittingState,
	isReviewClockHeld,
} from "./sitting-state.mjs";
import {
	readQuizElement,
	writeWord,
	formatWord,
	world,
} from "../../../adapters/core.mjs";
import { CHOICE, CONFIRM_TWO, NEXT, STEM } from "../consts/quiz-selectors.mjs";
import { buildQuestionView } from "./question-presentation.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderChoiceFace } from "../../../../shared/controls/render-choice-face.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { flight, showCurrentScore } from "./quiz-flight.mjs";
import { showTimer, startAnswerClock } from "./answer-timer.mjs";
import {
	buildQuestionCardCopy,
	paintPicks,
	paintQuestionCard,
	paintQuestionList,
} from "../views/live-question.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
export function showCurrentPicks() {
	const { question, required, canConfirm, hasAllPicks, picksLeft } =
		buildQuestionControls(sittingState.sitting);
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
		writeWord,
	);
}
export function buildActiveQuestionView(question, verdict = null) {
	return buildQuestionView({
		question,
		order: sittingState.sitting.choiceOrders[question.id],
		services: readServicesInPlay(),
		required: buildQuestionControls(sittingState.sitting).required,
		formatWord,
		escape: formatHtmlText,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
		verdict,
	});
}
function showQuestionCard({ question, position, roundLength, endsRound }) {
	applyLiveCard(buildQuestionCardCopy(shell));
	paintQuestionCard(
		sittingState.liveCard,
		{
			id: question.id,
			view: buildActiveQuestionView(question),
			counter: { n: position, m: roundLength },
			nextWord: endsRound ? "question.toEnd" : "question.next",
		},
		writeWord,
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
			applyQuizInput({ ...tag, type: "pick", choice: button.dataset.choice });
		} else if (button.matches(CONFIRM_TWO))
			applyQuizInput({ ...tag, type: "confirm" });
		else if (button.matches(NEXT)) applyQuizInput({ ...tag, type: "next" });
	});
}
export function showQuestion(isQuiet) {
	const model = buildQuestionControls(sittingState.sitting);
	const tag = buildInputTag();
	showQuestionCard(model);
	bindQuestionInput(sittingState.liveCard, tag);
	paintQuestionList(list, sittingState.liveCard);
	paintQuizScreen(world, "question");
	flight.stopEnding();
	showCurrentPicks();
	showTimer();
	showCurrentScore();
	if (!isQuiet) {
		flight.showLanding();
		window.scrollTo({ top: 0 });
		readQuizElement(STEM, sittingState.liveCard).focus({ preventScroll: true });
	}
	if (!isReviewClockHeld()) startAnswerClock();
}

let applyQuizInput;

export function bindQuestionDispatch(dispatchCallback) {
	applyQuizInput = dispatchCallback;
}
