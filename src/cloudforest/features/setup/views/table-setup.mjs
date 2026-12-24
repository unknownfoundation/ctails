// The setup dialog keeps the table choices and game choices in two steps.
import { PAGE_MAIN_ATTRIBUTE } from "../../../../shared/consts/focus.mjs";

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { SEAT_PORTRAIT_SIZE_PX } from "../../../config/seat-portraits.mjs";
import {
	ANSWER_MODE_ALOUD,
	ANSWER_MODE_PICK,
} from "../../../consts/game-vocabulary.mjs";
import { formatPortraitAddress } from "../../../shared/format-portrait-address.mjs";
import { buildRuleSource } from "../../../shared/rule-source.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";
import {
	ANSWERS_INPUT,
	AREA_BOX_CLASS,
	AREA_CHIP_CLASS,
	CAPTION_SETTING_CLASS,
	CAPTIONS_INPUT,
	DECK_CHOICES_CLASS,
	DECKS_CHOICE_CLASS,
	DRAW_ANIMAL_CLASS,
	DRAW_NAME_CLASS,
	LENGTH_CHOICES_CLASS,
	LENGTH_CLASS,
	NAME_FIELD_CLASS,
	NAME_IN_CLASS,
	PORTRAIT_CHOICES_ID,
	PORTRAIT_OPTION_CLASS,
	PORTRAIT_OWNER_CLASS,
	SET_BACK_CLASS,
	SET_CHOICE_CLASS,
	SET_GAME_CLASS,
	SET_MARK_CLASS,
	SET_NEXT_CLASS,
	SET_OF_CLASS,
	SET_PAGES_CLASS,
	SETUP_DIALOG_HEADING_ID,
	SETUP_DIALOG_ID,
	SETUP_OWL_CLASS,
	START,
	START_REASON_CLASS,
	TIMER_INPUT,
} from "../consts/setup-markup.mjs";

const countSlotPattern = /(\{count\})/;

const renderSetupPortrait = (animal, className) =>
	`<img data-animal="${formatHtmlText(animal)}"${className ? ` class="${className}"` : ""} src="${formatHtmlText(formatPortraitAddress(animal))}" alt="" width="${SEAT_PORTRAIT_SIZE_PX}" height="${SEAT_PORTRAIT_SIZE_PX}">`;

const renderCheckedAttribute = (isChecked) => (isChecked ? " checked" : "");

const renderTimerChoice = ({ seconds, index, chosen, renderClockReading }) => {
	const label = renderClockReading(seconds, {
		...buildRuleSource(`shared.timer.choices[${index}]`),
	});
	return `              <label class="${SET_CHOICE_CLASS} press-control"><input type="radio" name="${TIMER_INPUT}" value="${seconds}"${renderCheckedAttribute(seconds === chosen)}><span class="press-face">${label}</span></label>`;
};

const renderAreaChip = (area, areaNames) =>
	`              <button class="${AREA_CHIP_CLASS}" type="button" data-area="${area.id}" data-cards="${area.cards}" data-answered="0" aria-pressed="false"><span><span data-field="cloudsoup/index.json#areas[id=${area.id}].name">${formatHtmlText(areaNames[area.id])}</span></span></button>`;

const renderAllAreasChip = (renderWord) =>
	`              <button class="${AREA_CHIP_CLASS}" type="button" data-area="${ALL_AREAS}" aria-pressed="true"><span><span data-label="areas.all">${renderWord("areas.all")}</span></span></button>`;

// The chip shows the figure. Its spoken label also identifies the unit.
const renderCountBadge = (key, count, { renderWord, renderCountMark }) => {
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
};

const renderSeatChoice = (seatCount, markup) => {
	const { seatSettings, seatsParameter, allowedSeats } = markup;
	const word = renderCountBadge("setup.seatCount", Number(seatCount), markup);
	return `              <label class="${SET_CHOICE_CLASS} press-control"${allowedSeats.includes(seatCount) ? "" : " hidden"}><input type="radio" name="${seatsParameter}" value="${seatCount}"${renderCheckedAttribute(seatCount === seatSettings.chosen)}>${word}</label>`;
};

const renderPlayerRow = (
	seat,
	i,
	{ findPlayer, forest, use, renderWord, renderCountMark },
) => {
	const playerRecord = findPlayer(seat.player),
		seatNumber = i + 1;
	const nameLabel = `names.entries.${forest.nameSuggestions[i].sourceIndex}.name`;
	const nameText = renderWord(nameLabel);
	return `              <li><button class="draw ${DRAW_ANIMAL_CLASS}" type="button" aria-expanded="false" aria-controls="${PORTRAIT_CHOICES_ID}">${renderSetupPortrait(playerRecord?.animal)}${use("icon-next", "turn-mark")}<span class="visually-hidden" data-label="setup.drawAnimal" data-label-fill='{"name":{"label":"${nameLabel}"}}'>${renderWord("setup.drawAnimal", { name: nameText })}</span></button><span class="${NAME_FIELD_CLASS}"><label class="visually-hidden" for="player-name-${seatNumber}" ${renderCountMark("setup.nameLabel", seatNumber)}>${renderWord("setup.nameLabel", { count: seatNumber })}</label><textarea rows="1" class="${NAME_IN_CLASS}" id="player-name-${seatNumber}" placeholder="${nameText}" data-label-placeholder="${nameLabel}" maxlength="${forest.nameLimit}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next"></textarea><button class="${DRAW_NAME_CLASS}" type="button">${use("icon-next", "name-mark")}<span class="visually-hidden name-say" data-label="${nameLabel}">${nameText}</span><span class="visually-hidden" data-label="setup.drawName">${renderWord("setup.drawName")}</span></button></span></li>`;
};

const renderAnswerModeChoice = (value, { answers, renderWord }) => {
	const key = value === ANSWER_MODE_ALOUD ? "setup.aloud" : "common.choose";
	return `              <label class="${SET_CHOICE_CLASS} press-control"><input type="radio" name="${ANSWERS_INPUT}" value="${value}"${renderCheckedAttribute(value === answers.chosen)}><span class="press-face" data-label="${key}">${renderWord(key)}</span></label>`;
};

const renderPortraitChoices = ({ renderWord, seatPortraits }) => {
	return `    <div id="${PORTRAIT_CHOICES_ID}" class="portrait-choices" role="group" aria-label="${formatHtmlText(renderWord("setup.portraits"))}" hidden>
      ${seatPortraits
				.map(
					(
						animal,
					) => `<button type="button" class="${PORTRAIT_OPTION_CLASS}" data-portrait="${formatHtmlText(animal)}"
        aria-label="${formatHtmlText(renderWord(`review.animals.${animal}`))}" aria-pressed="false">${renderSetupPortrait(animal)}<span class="${PORTRAIT_OWNER_CLASS}" aria-hidden="true"></span></button>`,
				)
				.join("")}
    </div>
`;
};

const renderSeatSettingsPage = (markup) => {
	const {
		renderDrawing,
		seatSettings,
		seats,
		renderWord,
		findPlayer,
		seatPlaces,
	} = markup;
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
          ${renderDrawing("small-stump")}
          ${seats.map((seat, i) => renderSetupPortrait(findPlayer(seat.player)?.animal, `at-${seatPlaces[i]}`)).join("")}
        </div>
      </div>
    </div>
`;
};

const renderGameSettingsPage = (answerTimer, markup) => {
	const { renderWord, renderClockReading, areas, areaNames } = markup;
	return `    <div class="table-setup-page" data-page-of="2" role="group" aria-labelledby="page-2-heading">
      <h3 id="page-2-heading" data-label="setup.stepPlay">${renderWord("setup.stepPlay")}</h3>
          <fieldset class="group way">
            <legend data-label="setup.answers">${renderWord("setup.answers")}</legend>
            <div class="set-choices row answer-ways">
${renderAnswerModeChoice(ANSWER_MODE_PICK, markup)}
${renderAnswerModeChoice(ANSWER_MODE_ALOUD, markup)}
            </div>
          </fieldset>
          <fieldset class="group ${LENGTH_CLASS}">
            <legend data-label="setup.length">${renderWord("setup.length")}</legend>
            <div class="set-choices row ${LENGTH_CHOICES_CLASS}"></div>
          </fieldset>
          <fieldset class="group answer-timer">
            <legend data-label="setup.timer">${renderWord("setup.timer")}</legend>
            <div class="set-choices row">
${answerTimer.choices.map((seconds, index) => renderTimerChoice({ seconds, index, chosen: answerTimer.chosen, renderClockReading })).join("\n")}
            </div>
          </fieldset>
          <fieldset class="group ${DECKS_CHOICE_CLASS}" hidden>
            <legend data-label="setup.decks">${renderWord("setup.decks")}</legend>
            <div class="set-choices row ${DECK_CHOICES_CLASS}"></div>
          </fieldset>
          <fieldset class="group ${CAPTION_SETTING_CLASS}">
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
};

export const renderTableSetup = (markup) => {
	const {
		answerTimer,
		pageCount,
		gameId,
		seatSettings,
		nameSuggestions,
		renderWord,
		use,
		renderCountWord,
	} = markup;
	return `<dialog class="dialog-sheet set" id="${SETUP_DIALOG_ID}" aria-labelledby="${SETUP_DIALOG_HEADING_ID}" data-page="1" data-measure="min" data-game="${gameId}" data-seats="${seatSettings.chosen}" data-names="${formatHtmlText(nameSuggestions.join("|"))}" hidden>
  <header class="table-setup-head sheet-head">
    ${use(`game-mark-${gameId}`, SET_MARK_CLASS, "focusable")}
    <div class="set-heading">
      <h2 id="${SETUP_DIALOG_HEADING_ID}" tabindex="-1"><span class="table-setup-kicker" data-label="set.title">${renderWord("set.title")}</span> <span class="${SET_GAME_CLASS}" data-label="game.${gameId}">${renderWord(`game.${gameId}`)}</span></h2>
      <p class="${SETUP_OWL_CLASS}" role="status"></p>
    </div>
    <p class="table-setup-dots">${Array.from({ length: pageCount }, (_value, i) => `<span class="dot" data-of="${i + 1}"></span>`).join("")}<span class="visually-hidden ${SET_OF_CLASS}">${renderCountWord("set.page", 1)} ${renderCountWord("set.of", pageCount)}</span></p>
  </header>
  <div class="${SET_PAGES_CLASS}">
${renderPortraitChoices(markup)}${renderSeatSettingsPage(markup)}${renderGameSettingsPage(answerTimer, markup)}  </div>
  <footer class="set-foot dialog-sheet-actions dialog-sheet-foot dialog-sheet-actions-setup">
    <button class="action-button quiet-button ${SET_BACK_CLASS}" type="button"><span data-label="common.back">${renderWord("common.back")}</span></button>
    <button class="action-button ${SET_NEXT_CLASS}" ${PAGE_MAIN_ATTRIBUTE} type="button"><span data-label="setup.next">${renderWord("setup.next")}</span></button>
    <p class="${START_REASON_CLASS}" role="status" hidden></p>
    <button class="action-button set-start" ${PAGE_MAIN_ATTRIBUTE} id="${START}" type="button" hidden disabled aria-disabled="true"><span data-label="setup.start">${renderWord("setup.start")}</span></button>
  </footer>
</dialog>

`;
};
