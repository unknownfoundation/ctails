// A verdict behind a dialog returns focus when the dialog closes.
import {
	$,
	$$,
	ANSWER,
	CHOICE,
	CHOICES,
	CONFIRM_TWO,
	NEXT,
	NEXT_WORD,
	SIGNAL_LOG,
	STEM,
	TIMER,
	readDurationMs,
	put,
	sound,
	world,
} from "../../../adapters/core.mjs";
import { sittingState } from "./sitting-state.mjs";
import { stopClock, withdrawSignals } from "./answer-timer.mjs";
import { controls } from "../../../engine/sitting.mjs";
import { evidence } from "../../../engine/evidence.mjs";
import { activeQuestionView } from "./question-controls.mjs";
import {
	animateSunVerdict,
	setScore,
} from "../../flight/managers/score-flight.mjs";
import { applyDialogReturn, dialogState } from "./dialog-state.mjs";
const CLIMB_AFTER_NOTES = 3;
function drawVerdict(event, endsRound, info, view) {
	$(CHOICES, sittingState.liveCard).innerHTML = view.choices;
	const choiceStateByMark = {
		"picked-right": "right",
		"picked-wrong": "wrong",
		"omitted-right": "answer",
	};
	for (const button of $$(CHOICE, sittingState.liveCard)) {
		const choice = info.choices.find(
			(choice) => choice.id === button.dataset.choice,
		);
		button.dataset.state = choiceStateByMark[choice.mark] || "locked";
		button.setAttribute("aria-disabled", "true");
		button.disabled = false;
		button.classList.remove("is-capped");
		const isPicked = event.pickedIds.includes(choice.id);
		button.setAttribute("aria-checked", String(isPicked));
		if (choice.mark) {
			const mark = document.createElement("span");
			mark.className = "visually-hidden";
			put(
				mark,
				choice.mark === "picked-wrong" ? "verdict.wrong" : "verdict.right",
			);
			button.append(mark);
		}
	}
	world.dataset.state = event.outcome === "right" ? "right" : "wrong";
	sittingState.liveCard.classList.add("has-verdict", "is-" + event.outcome);
	$(ANSWER, sittingState.liveCard).open = true;
	$(CONFIRM_TWO, sittingState.liveCard).hidden = true;
	$(NEXT, sittingState.liveCard).hidden = false;
	put(
		$(NEXT_WORD, sittingState.liveCard),
		endsRound ? "question.toEnd" : "question.next",
	);
	$(TIMER, sittingState.liveCard).hidden = true;
	$(".question-result", sittingState.liveCard).hidden = false;
	const stem = $(STEM, sittingState.liveCard);
	stem.setAttribute(
		"aria-describedby",
		stem.getAttribute("aria-describedby").split(" ")[0],
	);
}
export function showVerdict(event, isQuiet) {
	stopClock();
	const { question, endsRound } = controls(sittingState.sitting);
	const info = evidence(question, event.pickedIds);
	const view = activeQuestionView(question, event);
	drawVerdict(event, endsRound, info, view);
	const isRight = event.outcome === "right";
	withdrawSignals();
	$(SIGNAL_LOG).replaceChildren();
	setScore();
	if (!isQuiet) {
		animateSunVerdict(isRight);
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
