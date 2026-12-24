// Live choices retain the tag of their original sitting and question.
import { renderChoiceFace } from "../../../../shared/controls/render-choice-face.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { hasControlSelection } from "../../../../shared/sound/bind-press.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import {
	focusQuizHeading,
	readQuizElement,
	scrollQuizToTop,
	world,
} from "../../../adapters/page-elements.mjs";
import { formatWord, writeWord } from "../../../adapters/script-words.mjs";
import { buildQuestionCardCopy } from "../adapters/quiz-elements.mjs";
import { CHOICE, CONFIRM_TWO, NEXT, STEM } from "../consts/quiz-selectors.mjs";
import { buildQuestionControls } from "../engine/sitting.mjs";
import {
	paintPicks,
	paintQuestionCard,
	paintQuestionList,
} from "../views/live-question.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
import { showTimer, startAnswerClock } from "./answer-timer.mjs";
import { buildQuestionView } from "./question-presentation.mjs";
import { hasOneRequiredPick } from "../engine/answer-choices.mjs";
import { flight, showCurrentScore } from "./quiz-flight.mjs";
import {
	applyLiveCard,
	buildInputTag,
	isReviewClockHeld,
	list,
	readServicesInPlay,
	shell,
	sittingState,
} from "./sitting-state.mjs";

let applyQuizInput;

const bindQuestionInput = (card, tag) => {
	card.addEventListener("click", (event) => {
		const button = event.target.closest("button");
		if (!button) return;
		if (button.matches(CHOICE)) {
			if (event.detail && hasControlSelection(button)) return;
			applyQuizInput({ ...tag, type: "pick", choice: button.dataset.choice });
		} else if (button.matches(CONFIRM_TWO))
			applyQuizInput({ ...tag, type: "confirm" });
		else if (button.matches(NEXT)) applyQuizInput({ ...tag, type: "next" });
	});
};

export const showCurrentPicks = () => {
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
			confirmHidden: hasOneRequiredPick(required),
			canConfirm,
			picksLeft,
			choices,
			word: canConfirm ? "common.confirm" : "question.confirmWaiting",
		},
		writeWord,
	);
};

export const buildActiveQuestionView = (question, verdict = null) => {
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
};

const showQuestionCard = ({ question, position, roundLength, nextWord }) => {
	applyLiveCard(buildQuestionCardCopy(shell));
	paintQuestionCard(
		sittingState.liveCard,
		{
			id: question.id,
			view: buildActiveQuestionView(question),
			counter: { n: position, m: roundLength },
			nextWord,
		},
		writeWord,
	);
};

export const showQuestion = (isQuiet) => {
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
		scrollQuizToTop();
		focusQuizHeading(readQuizElement(STEM, sittingState.liveCard));
	}
	if (!isReviewClockHeld()) startAnswerClock();
};

export const bindQuestionDispatch = (dispatchCallback) => {
	applyQuizInput = dispatchCallback;
};
