// The shared question shell and the timed reading configured by Forest.
import { T, renderCountMark } from "../../../pages/locales.mjs";
import { ruleBook } from "../../../pages/page-data.mjs";
import { renderClockReading, MINUTE } from "../../../pages/figures.mjs";

function timeBar(timer) {
	const words = timer.signals
		.map((s) => {
			const minute = s === MINUTE;
			const key = minute ? "timer.minutesLeft" : "timer.secondsLeft";
			const count = minute ? s / MINUTE : s;
			return `<span class="s${s}" ${renderCountMark(key, count)}>${T(key, { count })}</span>`;
		})
		.join("");
	const figures = timer.signals
		.map((s, i) =>
			renderClockReading(s, {
				className: "s" + s,
				setting: `cloudforest/config#shared.timer.signals[${i}]`,
			}),
		)
		.join("");
	return `<div class="t-bar" role="timer"><span class="t-word" aria-live="polite"><span class="s0" data-label="timer.toAnswer">${T("timer.toAnswer")}</span>${words}</span><span class="t-fig">${renderClockReading(timer.chosen, { className: "s0", setting: "cloudforest/config#shared.timer.chosen" })}${figures}</span></div>`;
}

export default (book = ruleBook) => ({
	markup: `<dialog id="question-window" class="dialog-sheet question-window" aria-labelledby="question-heading" aria-describedby="question-turn" hidden>
      <div class="question-portraits" aria-hidden="true"></div>
      <p id="question-turn" class="visually-hidden question-turn" role="status"></p>
      <article class="face question-panel">
        <div class="question-body">
          <div class="question-context"></div>
          <div class="question-timer"></div>
          <div class="question-content"><h2 id="question-heading" tabindex="-1"></h2></div>
        </div>
        <footer class="question-actions dialog-sheet-actions dialog-sheet-foot"></footer>
      </article>
    </dialog>`,
	pieces: { timer: timeBar(book.shared.timer) },
});
