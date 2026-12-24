// The table shell and the shared controls that surround a live game.

import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import { TABLE_ID } from "../../../consts/page-markup.mjs";
import {
	ACTION_LIGHTS_CLASS,
	CARD_FIGURE_CLASS,
	CENTRE_CLASS,
	DECKS_LEFT_CLASS,
	END_GAME,
	GAME_ELAPSED_CLASS,
	OWL_LINE_CLASS,
	OWL_PROMPT_CLASS,
	PAGE_HEADING,
	PAUSE_CONTROL_ID,
	RULES_OPEN,
	SHADE_ACTIONS_CLASS,
	SHADE_HAND_CLASS,
	SHADE_LANTERN_CLASS,
	TABLE_OWL_CLASS,
	TABLE_SPEECH_CLASS,
	TITLE_CLASS,
	TOOLS_CLASS,
	TURN_LIGHT_CLASS,
	DECKS_COUNT_CLASS,
	DECKS_WORDS_CLASS,
} from "../consts/table-markup.mjs";
import { renderAnnouncer } from "./announcer.mjs";
import { renderCritters, renderTableOwl } from "./critters.mjs";
import { renderEndGameIcon, renderPause } from "./pause.mjs";
import { renderPile, renderSuitChoice } from "./pile.mjs";
import { renderSeats } from "./seat.mjs";

const renderTableScenery = (renderDrawing) => `  ${renderDrawing("stump")}
  <div class="${TURN_LIGHT_CLASS}" aria-hidden="true"></div>
  <div class="${ACTION_LIGHTS_CLASS}" aria-hidden="true"></div>
  <svg class="table-shade" aria-hidden="true">
    <mask id="table-light-mask">
      <rect width="100%" height="100%" fill="white"/>
      <ellipse class="${SHADE_LANTERN_CLASS}" fill="black"/>
      <ellipse class="${SHADE_HAND_CLASS}" fill="black"/>
      <g class="${SHADE_ACTIONS_CLASS}"></g>
    </mask>
    <rect class="shade-ground" width="100%" height="100%" mask="url(#table-light-mask)"/>
  </svg>
  <div class="dark" aria-hidden="true"></div>

  ${renderDrawing("grove-left")}
  ${renderDrawing("grove-right")}

`;

const renderTableHeading = ({
	renderWord,
	use,
	renderDrawing,
	game,
	masthead,
	rulesAddress,
}) => `  <header class="${TITLE_CLASS}">
    ${masthead}
    <h1 id="${PAGE_HEADING}" tabindex="-1" data-label="game.${game}">${renderWord(`game.${game}`)}</h1>
    <p class="clock"><span class="game-clock"><span class="visually-hidden" data-label="clock.elapsed">${renderWord("clock.elapsed")}</span><time class="${GAME_ELAPSED_CLASS}"></time></span><span class="${DECKS_LEFT_CLASS}" hidden><span class="decks-portrait" aria-hidden="true"><span class="card-back"></span><span class="${DECKS_COUNT_CLASS}"></span></span><span class="visually-hidden ${DECKS_WORDS_CLASS}"></span></span><span class="${CARD_FIGURE_CLASS}" hidden></span></p>
  </header>
  <div class="${TABLE_OWL_CLASS}">
    <div class="${TABLE_SPEECH_CLASS}">
      <p class="${OWL_LINE_CLASS}" aria-hidden="true"></p>
      <p class="${OWL_PROMPT_CLASS}" role="status"></p>
    </div>
    ${renderTableOwl({ renderWord, renderDrawing })}
  </div>
  <div class="${TOOLS_CLASS}">
    <button class="action-button tool wood" type="button" id="${PAUSE_CONTROL_ID}"><span>${use("icon-pause", "icon-pause")}${use("icon-play", "icon-play")}<span class="tool-word tool-word-pause" data-label="tool.pause">${renderWord("tool.pause")}</span><span class="tool-word tool-word-resume" data-label="act.resume">${renderWord("act.resume")}</span></span></button>
    <a class="action-button tool wood" id="${RULES_OPEN}" href="${rulesAddress}"><span>${use("icon-rules")}<span class="tool-word" data-label="tool.rules">${renderWord("tool.rules")}</span></span></a>
    <button class="action-button tool wood" type="button" id="${END_GAME}" aria-haspopup="dialog"><span>${renderEndGameIcon(use)}<span class="tool-word" data-label="tool.end">${renderWord("tool.end")}</span></span></button>
  </div>

`;

export const renderTableShell = ({
	seatCount,
	masthead,
}) => `<main id="main" data-screen="${PAGE_SCREEN.setup}" data-seats="${seatCount}">
<div class="opening-table" role="status">${masthead}</div>
<section class="table" id="${TABLE_ID}" data-state="choose" data-signal="0" data-verdict="" data-cover="" data-seats="${seatCount}" ></section>\n`;

export const renderTableBoard = (markup) => {
	return (
		renderTableScenery(markup.renderDrawing) +
		renderTableHeading(markup) +
		`<div class="${CENTRE_CLASS}">${renderPile(markup)}</div>` +
		renderSeats(markup) +
		renderSuitChoice(markup) +
		renderAnnouncer()
	);
};

export const renderTableCover = (markup) =>
	renderPause(markup) + renderCritters(markup);
