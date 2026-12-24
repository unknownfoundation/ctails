// A verdict behind a dialog returns focus when the dialog closes.
import {
	readQuizElement,
	readDurationMilliseconds,
	writeWord,
	sound,
	world,
} from "../../../adapters/core.mjs";
import { SIGNAL_LOG } from "../consts/quiz-selectors.mjs";
import { sittingState } from "./sitting-state.mjs";
import { stopClock, clearPendingSignals } from "./answer-timer.mjs";
import { buildQuestionControls } from "../engine/sitting.mjs";
import { buildQuestionEvidence } from "../engine/evidence.mjs";
import { buildActiveQuestionView } from "./question-controls.mjs";
import { flight, showCurrentScore } from "./quiz-flight.mjs";
import { applyDialogReturn, dialogState } from "./dialog-state.mjs";
import { paintQuestionVerdict } from "../views/live-question.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
import { paintEmptyClockSignals } from "../views/timer-bar.mjs";
import { buildQuizElement } from "../adapters/quiz-input.mjs";
import { CLIMB_AFTER_NOTES_COUNT } from "../config/verdict-sound.mjs";
const choiceState = {
	"picked-right": "right",
	"picked-wrong": "wrong",
	"omitted-right": "answer",
};
export function showVerdict(event, isQuiet) {
	stopClock();
	const { question, endsRound } = buildQuestionControls(sittingState.sitting);
	const evidence = buildQuestionEvidence(question, event.pickedIds);
	const view = buildActiveQuestionView(question, event);
	const isRight = event.outcome === "right";
	const choices = new Map(
		evidence.choices.map(({ id, mark }) => [
			id,
			{
				state: choiceState[mark] || "locked",
				isPicked: event.pickedIds.includes(id),
				word: mark
					? mark === "picked-wrong"
						? "verdict.wrong"
						: "verdict.right"
					: null,
			},
		]),
	);
	paintQuestionVerdict(
		sittingState.liveCard,
		{
			view,
			choices,
			outcome: event.outcome,
			nextWord: endsRound ? "question.toEnd" : "question.next",
		},
		writeWord,
		buildQuizElement,
	);
	paintQuizScreen(world, isRight ? "right" : "wrong");
	clearPendingSignals();
	paintEmptyClockSignals(readQuizElement(SIGNAL_LOG));
	showCurrentScore();
	if (!isQuiet) {
		flight.showSunVerdict(isRight);
		if (event.outcome !== "late")
			sound.play(
				isRight ? "right" : "wrong",
				readDurationMilliseconds("--sound-note"),
			);
		if (isRight)
			sound.play(
				"climb",
				readDurationMilliseconds("--sound-note") * CLIMB_AFTER_NOTES_COUNT,
			);
		const heading = readQuizElement(
			".verdict-" + event.outcome,
			sittingState.liveCard,
		);
		if (dialogState.dialog) applyDialogReturn(heading);
		else {
			heading.focus({ preventScroll: true });
			heading.scrollIntoView({ block: "nearest" });
		}
	}
}
