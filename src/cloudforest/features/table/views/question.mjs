// The shared question shell and the timed reading configured by Forest.

import { SECONDS_PER_MINUTE } from "../../../../shared/consts/time.mjs";
import { buildRuleSource } from "../../../shared/rule-source.mjs";
import {
	QUESTION_ACTIONS_CLASS,
	QUESTION_BODY_CLASS,
	QUESTION_CONTENT_CLASS,
	QUESTION_CONTEXT_CLASS,
	QUESTION_HEADING,
	QUESTION_PANEL_CLASS,
	QUESTION_PORTRAITS_CLASS,
	QUESTION_TIMER_CLASS,
	QUESTION_TURN_CLASS,
	QUESTION_WINDOW_ID,
	TIMER_WORD_CLASS,
	TIMER_FIGURE_CLASS,
	TIMER_CHOSEN_CLASS,
} from "../consts/table-markup.mjs";

export const renderTimeBar = (
	timer,
	{ renderWord, renderCountMark, renderClockReading },
) => {
	const words = timer.signals
		.map((seconds) => {
			const minute = seconds === SECONDS_PER_MINUTE;
			const key = minute ? "timer.minutesLeft" : "timer.secondsLeft";
			const count = minute ? seconds / SECONDS_PER_MINUTE : seconds;
			return `<span class="s${seconds}" ${renderCountMark(key, count)}>${renderWord(key, { count })}</span>`;
		})
		.join("");
	const figures = timer.signals
		.map((seconds, i) =>
			renderClockReading(seconds, {
				className: `s${seconds}`,
				...buildRuleSource(`shared.timer.signals[${i}]`),
			}),
		)
		.join("");
	return `<div class="timer-bar" role="timer"><span class="${TIMER_WORD_CLASS}" aria-live="polite"><span class="${TIMER_CHOSEN_CLASS}" data-label="timer.toAnswer">${renderWord("timer.toAnswer")}</span>${words}</span><span class="${TIMER_FIGURE_CLASS}">${renderClockReading(timer.chosen, { className: TIMER_CHOSEN_CLASS, ...buildRuleSource("shared.timer.chosen") })}${figures}</span></div>`;
};

export const renderQuestionWindow =
	() => `<dialog id="${QUESTION_WINDOW_ID}" class="dialog-sheet question-window" aria-labelledby="${QUESTION_HEADING}" aria-describedby="question-turn" hidden>
      <div class="${QUESTION_PORTRAITS_CLASS}" aria-hidden="true"></div>
      <p id="question-turn" class="visually-hidden ${QUESTION_TURN_CLASS}" role="status"></p>
      <article class="face ${QUESTION_PANEL_CLASS}">
        <div class="${QUESTION_BODY_CLASS}">
          <div class="${QUESTION_CONTEXT_CLASS}"></div>
          <div class="${QUESTION_TIMER_CLASS}"></div>
          <div class="${QUESTION_CONTENT_CLASS}"><h2 id="${QUESTION_HEADING}" tabindex="-1"></h2></div>
        </div>
        <footer class="${QUESTION_ACTIONS_CLASS} dialog-sheet-actions dialog-sheet-foot"></footer>
      </article>
    </dialog>`;
