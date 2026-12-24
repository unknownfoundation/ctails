// The setup dialog keeps the table choices and game choices in two steps.
import {
	SETUP_DIALOG_ID,
	SETUP_DIALOG_HEADING_ID,
	START,
	PORTRAIT_CHOICES_ID,
	AREA_CHIP_CLASS,
	AREA_BOX_CLASS,
	SET_CHOICE_CLASS,
	ANSWERS_INPUT,
	TIMER_INPUT,
	CAPTIONS_INPUT,
} from "../consts/setup-markup.mjs";
import { SEAT_PORTRAIT_SIZE_PX } from "../../../config/seat-portraits.mjs";
import { SETUP_PAGE_COUNT } from "../../../config/setup.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	ring,
	ANSWERS_ALOUD,
	ANSWERS_PICK,
} from "../../../consts/game-vocabulary.mjs";

const countSlotPattern = /(\{count\})/;

const renderPortrait = (animal, portraits, className) =>
	`<img data-animal="${formatHtmlText(animal)}"${className ? ` class="${className}"` : ""} src="${portraits}${animal}.svg" alt="" width="${SEAT_PORTRAIT_SIZE_PX}" height="${SEAT_PORTRAIT_SIZE_PX}">`;
const renderCheckedAttribute = (isChecked) => (isChecked ? " checked" : "");

const renderTimerChoice = ({ seconds, index, chosen, renderClockReading }) => {
	const label = renderClockReading(seconds, {
		setting: `cloudforest/config#shared.timer.choices[${index}]`,
	});
	return `              <label class="${SET_CHOICE_CLASS} press-control"><input type="radio" name="${TIMER_INPUT}" value="${seconds}"${renderCheckedAttribute(seconds === chosen)}><span class="press-face">${label}</span></label>`;
};
const renderAreaChip = (area, areaNames) =>
	`              <button class="${AREA_CHIP_CLASS}" type="button" data-area="${area.id}" data-cards="${area.cards}" data-answered="0" aria-pressed="false"><span><span data-field="cloudsoup/index.json#areas[id=${area.id}].name">${formatHtmlText(areaNames[area.id])}</span></span></button>`;
const renderAllAreasChip = (renderWord) =>
	`              <button class="${AREA_CHIP_CLASS}" type="button" data-area="${ALL_AREAS}" aria-pressed="true"><span><span data-label="areas.all">${renderWord("areas.all")}</span></span></button>`;

export function renderTableSetup(markup) {
	const {
		answerTimer,
		gameId,
		seatSettings,
		nameSuggestions,
		renderWord,
		use,
		renderCountWord,
	} = markup;
	return `<dialog class="dialog-sheet set" id="${SETUP_DIALOG_ID}" aria-labelledby="${SETUP_DIALOG_HEADING_ID}" data-page="1" data-measure="min" data-game="${gameId}" data-seats="${seatSettings.chosen}" data-names="${formatHtmlText(nameSuggestions.join("|"))}" hidden>
  <header class="table-setup-head sheet-head">
    ${use(`game-mark-${gameId}`, "set-mark", "focusable")}
    <div class="set-heading">
      <h2 id="${SETUP_DIALOG_HEADING_ID}" tabindex="-1"><span class="table-setup-kicker" data-label="set.title">${renderWord("set.title")}</span> <span class="set-game" data-label="game.${gameId}">${renderWord(`game.${gameId}`)}</span></h2>
      <p class="setup-owl" role="status"></p>
    </div>
    <p class="table-setup-dots">${Array.from({ length: SETUP_PAGE_COUNT }, (_value, i) => `<span class="dot" data-of="${i + 1}"></span>`).join("")}<span class="visually-hidden set-of">${renderCountWord("set.page", 1)} ${renderCountWord("set.of", SETUP_PAGE_COUNT)}</span></p>
  </header>
  <div class="set-pages">
${renderPortraitChoices(markup)}${renderSeatSettingsPage(markup)}${renderGameSettingsPage(answerTimer, markup)}  </div>
  <footer class="set-foot dialog-sheet-actions dialog-sheet-foot dialog-sheet-actions-setup">
    <button class="action-button quiet-button set-back" type="button"><span data-label="common.back">${renderWord("common.back")}</span></button>
    <button class="action-button set-next" data-page-main type="button"><span data-label="setup.next">${renderWord("setup.next")}</span></button>
    <p class="start-reason" role="status" hidden></p>
    <button class="action-button set-start" data-page-main id="${START}" type="button" hidden disabled aria-disabled="true"><span data-label="setup.start">${renderWord("setup.start")}</span></button>
  </footer>
</dialog>

`;
}

// The chip shows the figure. Its spoken label also identifies the unit.
function renderCountBadge(key, count, { renderWord, renderCountMark }) {
	const label = renderWord(key, undefined, { count })
		.split(countSlotPattern)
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
	const { seatSettings, seatsParameter } = markup;
	const word = renderCountBadge("setup.seatCount", Number(seatCount), markup);
	return `              <label class="${SET_CHOICE_CLASS} press-control"${seatCount === "1" ? " hidden" : ""}><input type="radio" name="${seatsParameter}" value="${seatCount}"${renderCheckedAttribute(seatCount === seatSettings.chosen)}>${word}</label>`;
}

function renderPlayerRow(
	seat,
	i,
	{
		findPlayer,
		forest,
		portraits,
		use,
		renderWord,
		renderCountMark,
		nameSuggestions,
	},
) {
	const playerRecord = findPlayer(seat.player),
		seatNumber = i + 1;
	const nameField =
		"cloudforest/names.json#names[" +
		forest.nameSuggestions[i].sourceIndex +
		"]";
	return `              <li><button class="draw draw-animal" type="button" aria-expanded="false" aria-controls="${PORTRAIT_CHOICES_ID}">${renderPortrait(playerRecord?.animal, portraits)}${use("icon-next", "turn-mark")}<span class="visually-hidden" data-label="setup.drawAnimal" data-label-fill='{"name":{"field":"${nameField}"}}'>${renderWord("setup.drawAnimal", { name: formatHtmlText(nameSuggestions[i]) })}</span></button><span class="name-field"><label class="visually-hidden" for="player-name-${seatNumber}" ${renderCountMark("setup.nameLabel", seatNumber)}>${renderWord("setup.nameLabel", { count: seatNumber })}</label><textarea rows="1" class="name-in" id="player-name-${seatNumber}" placeholder="${formatHtmlText(nameSuggestions[i])}" data-field-placeholder="${nameField}" maxlength="${forest.nameLimit}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next"></textarea><button class="draw-name" type="button">${use("icon-next", "name-mark")}<span class="visually-hidden name-say" data-field="${nameField}">${formatHtmlText(nameSuggestions[i])}</span><span class="visually-hidden" data-label="setup.drawName">${renderWord("setup.drawName")}</span></button></span></li>`;
}

function renderAnswerModeChoice(value, { answers, renderWord }) {
	const key = value === ANSWERS_ALOUD ? "setup.aloud" : "common.choose";
	return `              <label class="${SET_CHOICE_CLASS} press-control"><input type="radio" name="${ANSWERS_INPUT}" value="${value}"${renderCheckedAttribute(value === answers.chosen)}><span class="press-face" data-label="${key}">${renderWord(key)}</span></label>`;
}

function renderPortraitChoices({ renderWord, seatPortraits, portraits }) {
	return `    <div id="${PORTRAIT_CHOICES_ID}" class="portrait-choices" role="group" aria-label="${formatHtmlText(renderWord("setup.portraits"))}" hidden>
      ${seatPortraits
				.map(
					(
						animal,
					) => `<button type="button" class="portrait-option" data-portrait="${formatHtmlText(animal)}"
        aria-label="${formatHtmlText(renderWord(`review.animals.${animal}`))}" aria-pressed="false">${renderPortrait(animal, portraits)}<span class="portrait-owner" aria-hidden="true"></span></button>`,
				)
				.join("")}
    </div>
`;
}

function renderSeatSettingsPage(markup) {
	const { drawing, seatSettings, seats, renderWord, portraits, findPlayer } =
		markup;
	return `    <div class="table-setup-page" data-page-of="1" role="group" aria-labelledby="page-1-heading">
      <h3 id="page-1-heading" data-label="setup.stepTable">${renderWord("setup.stepTable")}</h3>
      <div class="table-setup-grid">
        <div class="table-setup-column">
          <fieldset class="group">
            <legend data-label="setup.seats">${renderWord("setup.seats")}</legend>
            <div class="set-choices seats-row">
${seatSettings.choices.map((count) => renderSeatChoice(count, markup)).join("\n")}
            </div>
          </fieldset>
          <section class="group" aria-labelledby="players-head">
            <h4 id="players-head" data-label="setup.players">${renderWord("setup.players")}</h4>
            <ul class="players">
${seats.map((seat, index) => renderPlayerRow(seat, index, markup)).join("\n")}
            </ul>
          </section>
        </div>
        <div class="ring" aria-hidden="true">
          ${drawing("small-stump")}
          ${seats.map((seat, i) => renderPortrait(findPlayer(seat.player)?.animal, portraits, `at-${ring[i]}`)).join("")}
        </div>
      </div>
    </div>
`;
}

function renderGameSettingsPage(answerTimer, markup) {
	const { renderWord, renderClockReading, areas, areaNames } = markup;
	return `    <div class="table-setup-page" data-page-of="2" role="group" aria-labelledby="page-2-heading">
      <h3 id="page-2-heading" data-label="setup.stepPlay">${renderWord("setup.stepPlay")}</h3>
          <fieldset class="group way">
            <legend data-label="setup.answers">${renderWord("setup.answers")}</legend>
            <div class="set-choices row answer-ways">
${renderAnswerModeChoice(ANSWERS_PICK, markup)}
${renderAnswerModeChoice(ANSWERS_ALOUD, markup)}
            </div>
          </fieldset>
          <fieldset class="group length">
            <legend data-label="setup.length">${renderWord("setup.length")}</legend>
            <div class="set-choices row length-choices"></div>
          </fieldset>
          <fieldset class="group answer-timer">
            <legend data-label="setup.timer">${renderWord("setup.timer")}</legend>
            <div class="set-choices row">
${answerTimer.choices.map((seconds, index) => renderTimerChoice({ seconds, index, chosen: answerTimer.chosen, renderClockReading })).join("\n")}
            </div>
          </fieldset>
          <fieldset class="group decks-choice" hidden>
            <legend data-label="setup.decks">${renderWord("setup.decks")}</legend>
            <div class="set-choices row deck-choices"></div>
          </fieldset>
          <fieldset class="group caption-setting">
            <legend data-label="setup.caption">${renderWord("setup.caption")}</legend>
            <div class="set-choices row">
              <label class="${SET_CHOICE_CLASS} press-control"><input type="radio" name="${CAPTIONS_INPUT}" value="on"><span class="press-face" data-label="setup.on">${renderWord("setup.on")}</span></label>
              <label class="${SET_CHOICE_CLASS} press-control"><input type="radio" name="${CAPTIONS_INPUT}" value="off"><span class="press-face" data-label="setup.off">${renderWord("setup.off")}</span></label>
            </div>
          </fieldset>
          <section class="group ${AREA_BOX_CLASS}" aria-labelledby="areas-head">
            <h4 id="areas-head" data-label="areas.heading">${renderWord("areas.heading")}</h4>
            <div class="chips area-chips" role="group" aria-labelledby="areas-head">
${renderAllAreasChip(renderWord)}
${areas.map((area) => renderAreaChip(area, areaNames)).join("\n")}
            </div>
          </section>
    </div>
`;
}
