// A letter tile keeps an area identifiable when the catalogue supplies no service art.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";
import { renderServiceIcon } from "./service-icon.mjs";

const letterTile = (initial, drawing) =>
	`<span class="service-icon letter-tile">${drawing("letter-tile", { letter: formatHtmlText(initial) })}</span>`;
const icons = ({ iconAddresses, initial }, drawing) =>
	`<span class="qz-icons" aria-hidden="true">${iconAddresses.map(renderServiceIcon).join("") || letterTile(initial, drawing)}</span>`;
const quizName = ({ isAll, field, name }, L) =>
	isAll
		? L("areas.all", {}, "span", ' class="qz-name"')
		: `<span class="qz-name" data-field="${formatHtmlText(field)}">${formatHtmlText(name)}</span>`;
const questionCount = (n, L) => {
	return L(
		"home.questionCount",
		{ n },
		"span",
		' class="qz-count" data-label-fill="' +
			formatHtmlText(JSON.stringify({ n })) +
			'"',
	);
};
const quizRow = (row, L, drawing) =>
	`<li><button type="button" class="press-control press-row qz" data-area="${row.id}" data-name="${formatHtmlText(row.name)}" aria-haspopup="dialog" disabled><span class="press-face">${icons(row, drawing)}<span class="qz-text">${quizName(row, L)}${questionCount(row.questionCount, L)}</span></span></button></li>`;

function noQuestions(unlisted, T) {
	const names = unlisted.map(
		(area) =>
			`<span data-field="${formatHtmlText(area.field)}">${formatHtmlText(area.name)}</span>`,
	);
	const next = T("home.listNext"),
		last = T("home.listLast");
	const areas = names.reduce((first, name, index) =>
		fillMarkup(index === names.length - 1 ? last : next, { first, next: name }),
	);
	const fill = {
		areas: { disjunction: unlisted.map((area) => area.field) },
	};
	return (
		'<p class="qz-none"' +
		labelAttributes("home.noQuestions", fill, formatHtmlText) +
		">" +
		fillMarkup(T("home.noQuestions"), { areas }) +
		"</p>"
	);
}

const renderHome = ({ rows, unlisted, renderMasthead, drawing, L, T }) =>
	`    <section class="screen home" id="home" aria-labelledby="home-h">
      <div class="card card-surface panel">
        ${renderMasthead()}
        <ul class="quizzes">
          ${rows.map((row) => quizRow(row, L, drawing)).join("\n          ")}
        </ul>
        ${unlisted.length ? noQuestions(unlisted, T) : ""}
      </div>
    </section>`;

export { renderHome };
