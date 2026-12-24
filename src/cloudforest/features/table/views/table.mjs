// The table shell and the shared controls that surround a live game.
import { TABLE_ID } from "../../../consts/page-markup.mjs";
import {
	PAUSE_CONTROL_ID,
	RULES_OPEN,
	END_GAME,
	PAGE_HEADING,
} from "../consts/table-markup.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import { renderSeats } from "./seat.mjs";
import { renderPile, renderSuitChoice } from "./pile.mjs";
import { renderAnnouncer } from "./announcer.mjs";
import { renderPause, renderEndGameIcon } from "./pause.mjs";
import { renderCreatures, renderTableOwl } from "./creatures.mjs";

export const renderTableShell = ({
	seatCount,
	masthead,
}) => `<main id="main" data-screen="${PAGE_SCREEN.setup}" data-seats="${seatCount}">
<div class="opening-table" role="status">${masthead}</div>
<section class="table" id="${TABLE_ID}" data-state="choose" data-signal="0" data-verdict="" data-cover="" data-seats="${seatCount}" ></section>\n`;

const renderTableScenery = (drawing) => `  ${drawing("stump")}
  <div class="turn-light" aria-hidden="true"></div>
  <div class="action-lights" aria-hidden="true"></div>
  <svg class="table-shade" aria-hidden="true">
    <mask id="table-light-mask">
      <rect width="100%" height="100%" fill="white"/>
      <ellipse class="shade-lantern" fill="black"/>
      <ellipse class="shade-hand" fill="black"/>
      <g class="shade-actions"></g>
    </mask>
    <rect class="shade-ground" width="100%" height="100%" mask="url(#table-light-mask)"/>
  </svg>
  <div class="dark" aria-hidden="true"></div>

  ${drawing("grove-left")}
  ${drawing("grove-right")}

`;

const renderTableHeading = ({
	renderWord,
	use,
	drawing,
	game,
	masthead,
	rulesAddress,
}) => `  <header class="title">
    ${masthead}
    <h1 id="${PAGE_HEADING}" tabindex="-1" data-label="game.${game}">${renderWord("game." + game)}</h1>
    <p class="clock"><span class="game-clock"><span class="visually-hidden" data-label="clock.elapsed">${renderWord("clock.elapsed")}</span><time class="game-elapsed"></time></span><span class="decks-left" hidden><span class="decks-portrait" aria-hidden="true"><span class="card-back"></span><span class="decks-count"></span></span><span class="visually-hidden decks-words"></span></span><span class="card-figure" hidden></span></p>
  </header>
  <div class="table-owl">
    <div class="table-speech">
      <p class="owl-line" aria-hidden="true"></p>
      <p class="owl-prompt" role="status"></p>
    </div>
    ${renderTableOwl({ renderWord, drawing })}
  </div>
  <div class="tools">
    <button class="action-button tool wood" type="button" id="${PAUSE_CONTROL_ID}"><span>${use("icon-pause", "icon-pause")}${use("icon-play", "icon-play")}<span class="tool-word tool-word-pause" data-label="tool.pause">${renderWord("tool.pause")}</span><span class="tool-word tool-word-resume" data-label="act.resume">${renderWord("act.resume")}</span></span></button>
    <a class="action-button tool wood" id="${RULES_OPEN}" href="${rulesAddress}"><span>${use("icon-rules")}<span class="tool-word" data-label="tool.rules">${renderWord("tool.rules")}</span></span></a>
    <button class="action-button tool wood" type="button" id="${END_GAME}" aria-haspopup="dialog"><span>${renderEndGameIcon(use)}<span class="tool-word" data-label="tool.end">${renderWord("tool.end")}</span></span></button>
  </div>

`;

export function buildTablePart(markup) {
	return {
		board:
			renderTableScenery(markup.drawing) +
			renderTableHeading(markup) +
			`<div class="centre">${renderPile(markup)}</div>` +
			renderSeats(markup) +
			renderSuitChoice(markup) +
			renderAnnouncer(),
		cover: renderPause(markup) + renderCreatures(markup),
	};
}
