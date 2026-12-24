// The question card in static reading order, also used as the live card's shell.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { QUESTION_SCORE_WORD } from "../../../consts/quiz-vocabulary.mjs";
import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../shared/marked-words.mjs";
import { renderVerdictHeading } from "./verdict-heading.mjs";

const renderProgress = ({ counter, score, progressFill: fill }, renderWord) => {
	return (
		'<span class="question-where"' +
		renderLabelAttributes("question.progress", fill, formatHtmlText) +
		">" +
		renderFilledMarkup(renderWord("question.progress"), {
			counter:
				'<span class="counter">' +
				renderWord("question.counter", counter) +
				"</span>",
			mark:
				'<span class="question-dot" aria-hidden="true">' +
				renderWord("question.mark") +
				"</span>",
			score:
				'<span class="question-right">' +
				renderWord(QUESTION_SCORE_WORD, score) +
				"</span>",
		}) +
		"</span>"
	);
};

const renderAnswerLine = (correctChoices, renderLabelledWord, renderWord) => {
	const list = renderWord("answer.list");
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
					renderLabelAttributes("answer.list", fill, formatHtmlText) +
					">" +
					renderFilledMarkup(list, { first: first.html, next: next.html }) +
					"</span>",
			};
		});
	const fill = { label: { label: "choice.answer" }, answers: answers.source };
	return (
		'<p class="static-answer"' +
		renderLabelAttributes("answer.line", fill, formatHtmlText) +
		">" +
		renderFilledMarkup(renderWord("answer.line"), {
			label: renderLabelledWord("choice.answer"),
			answers: answers.html,
		}) +
		"</p>"
	);
};

// The first card supplies the timer slots for the live shell.
const renderQuestionTimer = (renderLabelledWord) => {
	return `<div class="timer" data-signal="none"><div class="timer-top" id="question-time">${renderLabelledWord("timer.label", {}, { tag: "span", attributes: ' class="timer-label"' })}<span class="timer-figure"></span></div><div class="bar" aria-hidden="true"><span class="bar-fill"></span></div></div>`;
};

export const renderQuestion = ({
	model,
	view,
	renderMasthead,
	renderLabelledWord,
	renderWord,
}) => {
	const { position, correctChoices, isFirst } = model;
	return `<li class="question" id="question-${position}">
    <article class="card card-surface" aria-labelledby="question-${position}-stem">
      <div class="question-reading">
      ${renderMasthead()}
      <p class="question-head" id="question-${position}-progress">${renderProgress(model, renderWord)}</p>${isFirst ? `\n      ${renderQuestionTimer(renderLabelledWord)}` : ""}
      <h2 class="stem" id="question-${position}-stem" aria-describedby="question-${position}-progress${isFirst ? " question-time" : ""}" tabindex="-1">${view.stem}</h2><p class="pick-count"${view.pickCount ? "" : " hidden"}>${view.pickCount}</p>
      <div class="question-result" hidden>
        ${renderVerdictHeading("right", renderLabelledWord("verdict.right", {}, { tag: "b" }))}
        ${renderVerdictHeading("wrong", renderLabelledWord("verdict.notThis", {}, { tag: "b" }))}
        ${renderVerdictHeading("late", renderLabelledWord("verdict.lateLine", {}, { tag: "b" }))}
      </div>
      <ul class="choices">${view.choices}</ul>
      <details class="answer" open><summary class="action-button quiet-button">${renderLabelledWord("question.answer")}</summary>
        ${renderAnswerLine(correctChoices, renderLabelledWord, renderWord)}
      </details>
      </div>
      <div class="question-actions dialog-sheet-actions">
        <button type="button" class="action-button confirm-two" aria-disabled="true" disabled hidden>${renderLabelledWord("common.confirm")}</button>
        <button type="button" class="action-button next" disabled hidden>${renderLabelledWord("question.next")}</button>
      </div>
    </article></li>`;
};
