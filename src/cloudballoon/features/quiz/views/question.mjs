// The question card in static reading order, also used as the live card's shell.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { L, T, say } from "../../../pages/locales.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";
import { prepareReadingQuestion } from "../../../pages/reading-question.mjs";
import {
	REVIEW_QUESTIONS,
	SERVICES_BY_CARD_KEY,
} from "../../../pages/read-catalogue.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { questionView } from "../question-view.mjs";
import { renderChoiceFace } from "../../../../shared/controls/render-choice-face.mjs";
import { renderVerdictHeading } from "../../../../shared/controls/verdict-heading.mjs";
import { renderSmallMasthead } from "../../flight/views/masthead.mjs";

function renderProgress({ counter, score, progressFill: fill }) {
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

function renderAnswerLine(correctChoices) {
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
function renderQuestionTimer() {
	return `<div class="timer" data-signal="none"><div class="timer-top" id="question-time">${L("timer.label", {}, "span", ' class="timer-label"')}<span class="timer-fig"></span></div><div class="bar" aria-hidden="true"><span class="bar-fill"></span></div></div>`;
}

export function renderQuestion(question, index) {
	const model = prepareReadingQuestion(
		question,
		index,
		REVIEW_QUESTIONS.length,
	);
	const { position: n, field, correctChoices, isFirst } = model;
	const view = questionView({
		question,
		order: question.choices.map((choice) => choice.id),
		services: SERVICES_BY_CARD_KEY,
		required: correctChoices.length,
		say,
		escape: formatHtmlText,
		field,
		staticReading: true,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
	});
	return `<li class="question" id="q${n}">
    <article class="card card-surface" aria-labelledby="q${n}-stem">
      <div class="question-reading">
      ${renderSmallMasthead()}
      <p class="question-head" id="q${n}-progress">${renderProgress(model)}</p>${isFirst ? "\n      " + renderQuestionTimer() : ""}
      <h2 class="stem" id="q${n}-stem" aria-describedby="q${n}-progress${isFirst ? " question-time" : ""}" tabindex="-1">${view.stem}</h2><p class="pick-count"${view.pickCount ? "" : " hidden"}>${view.pickCount}</p>
      <div class="question-result" hidden>
        ${renderVerdictHeading("right", L("verdict.right", {}, "b"))}
        ${renderVerdictHeading("wrong", L("verdict.notThis", {}, "b"))}
        ${renderVerdictHeading("late", L("verdict.lateLine", {}, "b"))}
      </div>
      <ul class="choices">${view.choices}</ul>
      <details class="answer" open><summary class="action-button quiet-button">${L("question.answer")}</summary>
        ${renderAnswerLine(correctChoices)}
      </details>
      </div>
      <div class="question-actions dialog-sheet-actions">
        <button type="button" class="action-button confirm-two" aria-disabled="true" disabled hidden>${L("common.confirm")}</button>
        <button type="button" class="action-button next" disabled hidden>${L("question.next")}</button>
      </div>
    </article></li>`;
}
