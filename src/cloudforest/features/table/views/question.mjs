// The shared question shell and the timed reading configured by Forest.
import {
	QUESTION_WINDOW_ID,
	QUESTION_HEADING,
} from "../consts/table-markup.mjs";
import { SECONDS_PER_MINUTE } from "../../../../shared/consts/time.mjs";

function renderTimeBar(
	timer,
	{ renderWord, renderCountMark, renderClockReading },
) {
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
				className: "s" + seconds,
				setting: `cloudforest/config#shared.timer.signals[${i}]`,
			}),
		)
		.join("");
	return `<div class="timer-bar" role="timer"><span class="timer-word" aria-live="polite"><span class="timer-chosen" data-label="timer.toAnswer">${renderWord("timer.toAnswer")}</span>${words}</span><span class="timer-figure">${renderClockReading(timer.chosen, { className: "timer-chosen", setting: "cloudforest/config#shared.timer.chosen" })}${figures}</span></div>`;
}

export const buildQuestionPart = (timer, words) => ({
	markup: `<dialog id="${QUESTION_WINDOW_ID}" class="dialog-sheet question-window" aria-labelledby="${QUESTION_HEADING}" aria-describedby="question-turn" hidden>
      <div class="question-portraits" aria-hidden="true"></div>
      <p id="question-turn" class="visually-hidden question-turn" role="status"></p>
      <article class="face question-panel">
        <div class="question-body">
          <div class="question-context"></div>
          <div class="question-timer"></div>
          <div class="question-content"><h2 id="${QUESTION_HEADING}" tabindex="-1"></h2></div>
        </div>
        <footer class="question-actions dialog-sheet-actions dialog-sheet-foot"></footer>
      </article>
    </dialog>`,
	pieces: { timer: renderTimeBar(timer, words) },
});
