// The setup dialog keeps the table choices and game choices in two steps.
import { SEAT_PORTRAIT_SIZE } from "../../../config/seat-portraits.mjs";
import { SETUP_PAGE_COUNT } from "../../../config/setup.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { RING, ANSWERS_ALOUD } from "../../../consts/game-vocabulary.mjs";

const renderPortrait = (animal, PORTRAITS, className) =>
	`<img data-animal="${formatHtmlText(animal)}"${className ? ` class="${className}"` : ""} src="${PORTRAITS}${animal}.svg" alt="" width="${SEAT_PORTRAIT_SIZE}" height="${SEAT_PORTRAIT_SIZE}">`;
const renderCheckedAttribute = (isChecked) => (isChecked ? " checked" : "");

const renderTimerChoice = (seconds, index, chosen, renderClockReading) => {
	const label = renderClockReading(seconds, {
		setting: "cloudforest/config#shared.timer.choices[" + index + "]",
	});
	return `              <label class="set-choice press-control"><input type="radio" name="timer" value="${seconds}"${renderCheckedAttribute(seconds === chosen)}><span class="press-face">${label}</span></label>`;
};
const renderAreaChip = (area, areaNames) =>
	`              <button class="chip" type="button" data-area="${area.id}" data-cards="${area.cards}" data-answered="0" aria-pressed="false"><span><span data-field="cloudsoup/index.json#areas[id=${area.id}].name">${formatHtmlText(areaNames[area.id])}</span></span></button>`;
const renderAllAreasChip = (T) =>
	`              <button class="chip" type="button" data-area="${ALL_AREAS}" aria-pressed="true"><span><span data-label="areas.all">${T("areas.all")}</span></span></button>`;

export function renderTableSetup(markup) {
	const {
		answerTimer,
		gameId,
		SEAT_SETTINGS,
		nameSuggestions,
		T,
		use,
		renderCountWord,
	} = markup;
	return `<dialog class="dialog-sheet set" id="set" aria-labelledby="set-h" data-page="1" data-measure="min" data-game="${gameId}" data-seats="${SEAT_SETTINGS.chosen}" data-names="${formatHtmlText(nameSuggestions.join("|"))}" hidden>
  <header class="table-setup-head sheet-head">
    ${use("gm-" + gameId, "set-mark", "focusable")}
    <div class="set-heading">
      <h2 id="set-h" tabindex="-1"><span class="table-setup-kicker" data-label="set.title">${T("set.title")}</span> <span class="set-game" data-label="game.${gameId}">${T("game." + gameId)}</span></h2>
      <p class="setup-owl" role="status"></p>
    </div>
    <p class="table-setup-dots">${Array.from({ length: SETUP_PAGE_COUNT }, (_, i) => `<span class="dot" data-of="${i + 1}"></span>`).join("")}<span class="visually-hidden set-of">${renderCountWord("set.page", 1)} ${renderCountWord("set.of", SETUP_PAGE_COUNT)}</span></p>
  </header>
  <div class="set-pages">
${renderPortraitChoices(markup)}${renderSeatSettingsPage(markup)}${renderGameSettingsPage(answerTimer, markup)}  </div>
  <footer class="set-foot dialog-sheet-actions dialog-sheet-foot dialog-sheet-actions-setup">
    <button class="action-button quiet-button set-back" type="button"><span data-label="common.back">${T("common.back")}</span></button>
    <button class="action-button set-next" data-page-main type="button"><span data-label="setup.next">${T("setup.next")}</span></button>
    <p class="start-reason" role="status" hidden></p>
    <button class="action-button set-start" data-page-main id="start" type="button" hidden disabled aria-disabled="true"><span data-label="setup.start">${T("setup.start")}</span></button>
  </footer>
</dialog>

`;
}

// The chip shows the figure. Its spoken label also identifies the unit.
function renderCountBadge(key, count, { T, renderCountMark }) {
	const label = T(key, undefined, count)
		.split(/(\{count\})/)
		.filter(Boolean)
		.map((part) =>
			part === "{count}"
				? count
				: `<span class="visually-hidden">${part}</span>`,
		)
		.join("");
	return `<span class="press-face" ${renderCountMark(key, count)}>${label}</span>`;
}

function renderSeatChoice(seatCount, markup) {
	const { SEAT_SETTINGS } = markup;
	const word = renderCountBadge("setup.seatCount", Number(seatCount), markup);
	return `              <label class="set-choice press-control"${seatCount === "1" ? " hidden" : ""}><input type="radio" name="seats" value="${seatCount}"${renderCheckedAttribute(seatCount === SEAT_SETTINGS.chosen)}>${word}</label>`;
}

function renderPlayerRow(
	seat,
	i,
	{ findPlayer, forest, PORTRAITS, use, T, renderCountMark, nameSuggestions },
) {
	const playerRecord = findPlayer(seat.player),
		seatNumber = i + 1;
	const nameField =
		"cloudforest/names.json#names[" +
		forest.nameSuggestions[i].sourceIndex +
		"]";
	return `              <li><button class="draw draw-animal" type="button" aria-expanded="false" aria-controls="portrait-choices">${renderPortrait(playerRecord?.animal, PORTRAITS)}${use("i-next", "turn-mk")}<span class="visually-hidden" data-label="setup.drawAnimal" data-label-fill='{"name":{"field":"${nameField}"}}'>${T("setup.drawAnimal", { name: formatHtmlText(nameSuggestions[i]) })}</span></button><span class="name-field"><label class="visually-hidden" for="pn-${seatNumber}" ${renderCountMark("setup.nameLabel", seatNumber)}>${T("setup.nameLabel", { count: seatNumber })}</label><textarea rows="1" class="name-in" id="pn-${seatNumber}" placeholder="${formatHtmlText(nameSuggestions[i])}" data-field-placeholder="${nameField}" maxlength="${forest.nameLimit}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next"></textarea><button class="draw-name" type="button">${use("i-next", "name-mk")}<span class="visually-hidden nm-say" data-field="${nameField}">${formatHtmlText(nameSuggestions[i])}</span><span class="visually-hidden" data-label="setup.drawName">${T("setup.drawName")}</span></button></span></li>`;
}

function renderAnswerModeChoice(value, { answers, T }) {
	const key = value === ANSWERS_ALOUD ? "setup.aloud" : "common.choose";
	return `              <label class="set-choice press-control"><input type="radio" name="answers" value="${value}"${renderCheckedAttribute(value === answers.chosen)}><span class="press-face" data-label="${key}">${T(key)}</span></label>`;
}

function renderPortraitChoices({ T, SEAT_PORTRAITS, PORTRAITS }) {
	return `    <div id="portrait-choices" class="portrait-choices" role="group" aria-label="${formatHtmlText(T("setup.portraits"))}" hidden>
      ${SEAT_PORTRAITS.map(
				(
					animal,
				) => `<button type="button" class="portrait-option" data-portrait="${formatHtmlText(animal)}"
        aria-label="${formatHtmlText(T("review.animals." + animal))}" aria-pressed="false">${renderPortrait(animal, PORTRAITS)}<span class="portrait-owner" aria-hidden="true"></span></button>`,
			).join("")}
    </div>
`;
}

function renderSeatSettingsPage(markup) {
	const { drawing, SEAT_SETTINGS, SEATS, T, PORTRAITS, findPlayer } = markup;
	return `    <div class="table-setup-page" data-page-of="1" role="group" aria-labelledby="pg1-h">
      <h3 id="pg1-h" data-label="setup.stepTable">${T("setup.stepTable")}</h3>
      <div class="table-setup-grid">
        <div class="table-setup-column">
          <fieldset class="grp">
            <legend data-label="setup.seats">${T("setup.seats")}</legend>
            <div class="set-choices seats-row">
${SEAT_SETTINGS.choices.map((count) => renderSeatChoice(count, markup)).join("\n")}
            </div>
          </fieldset>
          <section class="grp" aria-labelledby="pl-head">
            <h4 id="pl-head" data-label="setup.players">${T("setup.players")}</h4>
            <ul class="players">
${SEATS.map((seat, index) => renderPlayerRow(seat, index, markup)).join("\n")}
            </ul>
          </section>
        </div>
        <div class="ring" aria-hidden="true">
          ${drawing("small-stump")}
          ${SEATS.map((seat, i) => renderPortrait(findPlayer(seat.player)?.animal, PORTRAITS, "at-" + RING[i])).join("")}
        </div>
      </div>
    </div>
`;
}

function renderGameSettingsPage(answerTimer, markup) {
	const { T, renderClockReading, areas, areaNames } = markup;
	return `    <div class="table-setup-page" data-page-of="2" role="group" aria-labelledby="pg2-h">
      <h3 id="pg2-h" data-label="setup.stepPlay">${T("setup.stepPlay")}</h3>
          <fieldset class="grp way">
            <legend data-label="setup.answers">${T("setup.answers")}</legend>
            <div class="set-choices row answer-ways">
${renderAnswerModeChoice("pick", markup)}
${renderAnswerModeChoice(ANSWERS_ALOUD, markup)}
            </div>
          </fieldset>
          <fieldset class="grp len">
            <legend data-label="setup.length">${T("setup.length")}</legend>
            <div class="set-choices row length-choices"></div>
          </fieldset>
          <fieldset class="grp answer-timer">
            <legend data-label="setup.timer">${T("setup.timer")}</legend>
            <div class="set-choices row">
${answerTimer.choices.map((seconds, index) => renderTimerChoice(seconds, index, answerTimer.chosen, renderClockReading)).join("\n")}
            </div>
          </fieldset>
          <fieldset class="grp decks-choice" hidden>
            <legend data-label="setup.decks">${T("setup.decks")}</legend>
            <div class="set-choices row deck-choices"></div>
          </fieldset>
          <fieldset class="grp caption-setting">
            <legend data-label="setup.caption">${T("setup.caption")}</legend>
            <div class="set-choices row">
              <label class="set-choice press-control"><input type="radio" name="captions" value="on"><span class="press-face" data-label="setup.on">${T("setup.on")}</span></label>
              <label class="set-choice press-control"><input type="radio" name="captions" value="off"><span class="press-face" data-label="setup.off">${T("setup.off")}</span></label>
            </div>
          </fieldset>
          <section class="grp areas" aria-labelledby="ar-head">
            <h4 id="ar-head" data-label="areas.heading">${T("areas.heading")}</h4>
            <div class="chips area-chips" role="group" aria-labelledby="ar-head">
${renderAllAreasChip(T)}
${areas.map((area) => renderAreaChip(area, areaNames)).join("\n")}
            </div>
          </section>
    </div>
`;
}
