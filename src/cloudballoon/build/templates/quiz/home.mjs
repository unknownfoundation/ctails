// A letter tile keeps an area identifiable when the catalogue supplies no service art.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { QUIZ_ROW_CLASS } from "../../../features/quiz/quiz.mjs";
import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../shared/marked-words.mjs";
import { renderSlotSourceAttribute } from "../../content/locales.mjs";
import { renderServiceIcon } from "./service-icon.mjs";

const renderLetterTile = (initial, renderDrawing) =>
	`<span class="service-icon letter-tile">${renderDrawing("letter-tile", { letter: formatHtmlText(initial) })}</span>`;

const renderQuizIcons = ({ iconAddresses, initial }, renderDrawing) =>
	`<span class="quiz-icons" aria-hidden="true">${iconAddresses.map(renderServiceIcon).join("") || renderLetterTile(initial, renderDrawing)}</span>`;

const renderQuizName = ({ isAll, field, name }, renderLabelledWord) =>
	isAll
		? renderLabelledWord(
				"areas.all",
				{},
				{ tag: "span", attributes: ' class="quiz-name"' },
			)
		: `<span class="quiz-name" data-field="${formatHtmlText(field)}">${formatHtmlText(name)}</span>`;

const renderQuestionCount = (questionCount, renderLabelledWord) => {
	return renderLabelledWord(
		"home.questionCount",
		{ n: questionCount },
		{
			tag: "span",
			attributes: ` class="quiz-count"${renderSlotSourceAttribute({ n: questionCount })}`,
		},
	);
};

const renderQuizRow = (row, renderLabelledWord, renderDrawing) =>
	`<li><button type="button" class="press-control press-row ${QUIZ_ROW_CLASS}" data-area="${row.id}" data-name="${formatHtmlText(row.name)}" aria-haspopup="dialog" disabled><span class="press-face">${renderQuizIcons(row, renderDrawing)}<span class="quiz-text">${renderQuizName(row, renderLabelledWord)}${renderQuestionCount(row.questionCount, renderLabelledWord)}</span></span></button></li>`;

const renderUnlistedAreas = (unlisted, renderWord) => {
	const names = unlisted.map(
		(area) =>
			`<span data-field="${formatHtmlText(area.field)}">${formatHtmlText(area.name)}</span>`,
	);
	const next = renderWord("home.listNext"),
		last = renderWord("home.listLast");
	const areas = names.reduce((first, name, index) =>
		renderFilledMarkup(index === names.length - 1 ? last : next, {
			first,
			next: name,
		}),
	);
	const fill = {
		areas: { disjunction: unlisted.map((area) => area.field) },
	};
	return (
		'<p class="quiz-none"' +
		renderLabelAttributes("home.noQuestions", fill, formatHtmlText) +
		">" +
		renderFilledMarkup(renderWord("home.noQuestions"), { areas }) +
		"</p>"
	);
};

const renderQuizList = ({
	rows,
	unlisted,
	renderMasthead,
	renderDrawing,
	renderLabelledWord,
	renderWord,
}) =>
	`    <section class="screen home" id="home" aria-labelledby="home-heading">
      <div class="card card-surface panel">
        ${renderMasthead()}
        <ul class="quizzes">
          ${rows.map((row) => renderQuizRow(row, renderLabelledWord, renderDrawing)).join("\n          ")}
        </ul>
        ${unlisted.length ? renderUnlistedAreas(unlisted, renderWord) : ""}
      </div>
    </section>`;

export { renderQuizList };
