// The question card in static reading order, also used as the live card's shell.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";
import { renderVerdictHeading } from "../../../../shared/controls/verdict-heading.mjs";

function renderProgress({ counter, score, progressFill: fill }, T) {
	return (
		'<span class="question-where"' +
		labelAttributes("question.progress", fill, formatHtmlText) +
		">" +
		fillMarkup(T("question.progress"), {
			counter:
				'<span class="counter">' + T("question.counter", counter) + "</span>",
			mark:
				'<span class="question-dot" aria-hidden="true">' +
				T("question.mark") +
				"</span>",
			score:
				'<span class="question-right">' +
				T("question.score", score) +
				"</span>",
		}) +
		"</span>"
	);
}

function renderAnswerLine(correctChoices, L, T) {
	const list = T("answer.list");
	const answers = correctChoices
		.map(({ field, text }) => {
			return {
				source: { field },
				html:
					'<span data-field="' +
					formatHtmlText(field) +
					'">' +
					formatHtmlText(text) +
					"</span>",
			};
		})
		.reduce((first, next) => {
			const fill = { first: first.source, next: next.source };
			return {
				source: { label: "answer.list", fill },
				html:
					"<span" +
					labelAttributes("answer.list", fill, formatHtmlText) +
					">" +
					fillMarkup(list, { first: first.html, next: next.html }) +
					"</span>",
			};
		});
	const fill = { label: { label: "choice.answer" }, answers: answers.source };
	return (
		'<p class="static-answer"' +
		labelAttributes("answer.line", fill, formatHtmlText) +
		">" +
		fillMarkup(T("answer.line"), {
			label: L("choice.answer"),
			answers: answers.html,
		}) +
		"</p>"
	);
}

// The first card supplies the live shell. The clock is hidden in static reading order.
function renderQuestionTimer(L) {
	return `<div class="timer" data-signal="none"><div class="timer-top" id="question-time">${L("timer.label", {}, "span", ' class="timer-label"')}<span class="timer-fig"></span></div><div class="bar" aria-hidden="true"><span class="bar-fill"></span></div></div>`;
}

export function renderQuestion({ model, view, renderMasthead, L, T }) {
	const { position: n, correctChoices, isFirst } = model;
	return `<li class="question" id="q${n}">
    <article class="card card-surface" aria-labelledby="q${n}-stem">
      <div class="question-reading">
      ${renderMasthead()}
      <p class="question-head" id="q${n}-progress">${renderProgress(model, T)}</p>${isFirst ? "\n      " + renderQuestionTimer(L) : ""}
      <h2 class="stem" id="q${n}-stem" aria-describedby="q${n}-progress${isFirst ? " question-time" : ""}" tabindex="-1">${view.stem}</h2><p class="pick-count"${view.pickCount ? "" : " hidden"}>${view.pickCount}</p>
      <div class="question-result" hidden>
        ${renderVerdictHeading("right", L("verdict.right", {}, "b"))}
        ${renderVerdictHeading("wrong", L("verdict.notThis", {}, "b"))}
        ${renderVerdictHeading("late", L("verdict.lateLine", {}, "b"))}
      </div>
      <ul class="choices">${view.choices}</ul>
      <details class="answer" open><summary class="action-button quiet-button">${L("question.answer")}</summary>
        ${renderAnswerLine(correctChoices, L, T)}
      </details>
      </div>
      <div class="question-actions dialog-sheet-actions">
        <button type="button" class="action-button confirm-two" aria-disabled="true" disabled hidden>${L("common.confirm")}</button>
        <button type="button" class="action-button next" disabled hidden>${L("question.next")}</button>
      </div>
    </article></li>`;
}
