// A letter tile keeps an area identifiable when the catalogue supplies no service art.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { L, T, say } from "../../../pages/locales.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";
import { QUIZZES, unlistedFields } from "../../../pages/read-catalogue.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import { renderServiceIcon } from "./service-icon.mjs";
import { renderLargeMasthead } from "../../flight/views/masthead.mjs";

// the quiz of all areas: no set of its own, it draws from every area's
const ALL_AREAS = "all";
const isAll = (z) => z.id === ALL_AREAS;
const nameOf = (z) => (isAll(z) ? say("areas.all") : z.name);
const letterTile = (name) =>
	`<span class="service-icon letter-tile">${drawing("letter-tile", { letter: formatHtmlText(name.trim()[0].toUpperCase()) })}</span>`;
const icons = (z) =>
	`<span class="qz-icons" aria-hidden="true">${(z.icons || []).map(renderServiceIcon).join("") || letterTile(nameOf(z))}</span>`;
const quizName = (z) =>
	isAll(z)
		? L("areas.all", {}, "span", ' class="qz-name"')
		: `<span class="qz-name" data-field="${formatHtmlText(z.field)}">${formatHtmlText(z.name)}</span>`;
const questionCount = (z) => {
	const n = z.questionCount;
	return L(
		"home.questionCount",
		{ n },
		"span",
		' class="qz-count" data-label-fill="' +
			formatHtmlText(JSON.stringify({ n })) +
			'"',
	);
};
const quizRow = (z) =>
	`<li><button type="button" class="press-control press-row qz" data-area="${z.id}" data-name="${formatHtmlText(nameOf(z))}" aria-haspopup="dialog" disabled><span class="press-face">${icons(z)}<span class="qz-text">${quizName(z)}${questionCount(z)}</span></span></button></li>`;

function noQuestions() {
	const names = unlistedFields.map(
		(area) =>
			`<span data-field="${formatHtmlText(area.field)}">${formatHtmlText(area.name)}</span>`,
	);
	const next = T("home.listNext"),
		last = T("home.listLast");
	const areas = names.reduce((first, name, index) =>
		fillMarkup(index === names.length - 1 ? last : next, { first, next: name }),
	);
	const fill = {
		areas: { disjunction: unlistedFields.map((area) => area.field) },
	};
	return (
		'<p class="qz-none"' +
		labelAttributes("home.noQuestions", fill, formatHtmlText) +
		">" +
		fillMarkup(T("home.noQuestions"), { areas }) +
		"</p>"
	);
}

const home = (
	logosFolder,
) => `    <section class="screen home" id="home" aria-labelledby="home-h">
      <div class="card card-surface panel">
        ${renderLargeMasthead(logosFolder)}
        <ul class="quizzes">
          ${QUIZZES.map(quizRow).join("\n          ")}
        </ul>
        ${unlistedFields.length ? noQuestions() : ""}
      </div>
    </section>`;

export { home };
