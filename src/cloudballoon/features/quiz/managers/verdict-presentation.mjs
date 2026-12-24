// A verdict behind a dialog returns focus when the dialog closes.
import {
	$,
	readDurationMs,
	put,
	sound,
	world,
} from "../../../adapters/core.mjs";
import { SIGNAL_LOG } from "../consts/quiz-selectors.mjs";
import { sittingState } from "./sitting-state.mjs";
import { stopClock, withdrawSignals } from "./answer-timer.mjs";
import { controls } from "../engine/sitting.mjs";
import { evidence } from "../engine/evidence.mjs";
import { activeQuestionView } from "./question-controls.mjs";
import { flight, publishScore } from "./quiz-flight.mjs";
import { applyDialogReturn, dialogState } from "./dialog-state.mjs";
import { paintQuestionVerdict } from "../views/live-question.mjs";
import { paintScreen } from "../views/screen.mjs";
import { clearClockSignals } from "../views/timer-bar.mjs";
import { makeQuizElement } from "../adapters/quiz-input.mjs";
import { CLIMB_AFTER_NOTES } from "../config/verdict-sound.mjs";
const CHOICE_STATE = {
	"picked-right": "right",
	"picked-wrong": "wrong",
	"omitted-right": "answer",
};
export function showVerdict(event, isQuiet) {
	stopClock();
	const { question, endsRound } = controls(sittingState.sitting);
	const info = evidence(question, event.pickedIds);
	const view = activeQuestionView(question, event);
	const isRight = event.outcome === "right";
	const choices = new Map(
		info.choices.map(({ id, mark }) => [
			id,
			{
				state: CHOICE_STATE[mark] || "locked",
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
		put,
		makeQuizElement,
	);
	paintScreen(world, isRight ? "right" : "wrong");
	withdrawSignals();
	clearClockSignals($(SIGNAL_LOG));
	publishScore();
	if (!isQuiet) {
		flight.animateSunVerdict(isRight);
		if (event.outcome !== "late")
			sound.play(isRight ? "right" : "wrong", readDurationMs("--snd-note"));
		if (isRight)
			sound.play("climb", readDurationMs("--snd-note") * CLIMB_AFTER_NOTES);
		const heading = $(".verdict-" + event.outcome, sittingState.liveCard);
		if (dialogState.dialog) applyDialogReturn(heading);
		else {
			heading.focus({ preventScroll: true });
			heading.scrollIntoView({ block: "nearest" });
		}
	}
}
