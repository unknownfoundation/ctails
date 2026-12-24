// "Choose a game": the page's own firs (the band of the forest on a phone, the row along the foot and the groves in
// the margins wider), the large masthead and a card for each game.

import { SETUP_ID } from "../../../consts/page-markup.mjs";
import { HOME_PAGE } from "../../../consts/resource-addresses.mjs";
import {
	FOREST_BAND_CLASS,
	GAME_OPEN_CLASS,
	SETUP_HEADING_ID,
} from "../consts/setup-markup.mjs";

export const renderGameCatalogueRow = (
	{ gameId, dataGame, isUnavailable, seats, seatSources, rulesAddress },
	{ renderWord, renderWordSpan, use },
) => {
	const key = "game.seats";
	const seatFill = JSON.stringify(seatSources);
	const description = `gamedescription.${gameId}`;
	const descriptionMarkup = renderWordSpan(description);
	const title = `<h3 id="game-heading-${gameId}" data-closed-set="cloudforest/rules#games[].game" data-closed-value="${dataGame}" data-label="game.${gameId}">${renderWord(`game.${gameId}`)}</h3>`;
	const openButton = `<button class="${GAME_OPEN_CLASS}" type="button" data-game="${gameId}" aria-labelledby="game-heading-${gameId}" aria-describedby="game-how-${gameId}" aria-haspopup="dialog"${isUnavailable ? " disabled" : ""}></button>`;
	const reason = isUnavailable
		? `<p class="game-reason" data-reason="owner-disabled">${renderWordSpan("offer.ownerDisabled")}</p>`
		: "";
	return `<li class="game${isUnavailable ? " is-off" : ""}" data-game="${gameId}">${use(`game-mark-${gameId}`, "game-mark", "focusable")}<div class="game-words">${title}<p class="game-how" id="game-how-${gameId}">${descriptionMarkup}</p><p class="game-seats" data-label="${key}" data-label-fill='${seatFill}'>${renderWord(key, { min: seats.minimum, max: seats.maximum })}</p>${reason}</div>${openButton}<p class="game-actions"><a class="game-rules" href="${rulesAddress}" id="game-rules-${gameId}" aria-labelledby="game-rules-${gameId} game-heading-${gameId}" data-label="tool.rules">${renderWord("tool.rules")}</a></p></li>`;
};

export const renderGameChoice = ({
	firstGame,
	games,
	renderDrawing,
	renderMasthead,
	...words
}) => {
	const { renderWord } = words;
	return `<section class="screen setup" id="${SETUP_ID}" data-game="${firstGame}" aria-labelledby="${SETUP_HEADING_ID}">
  <div class="${FOREST_BAND_CLASS}" aria-hidden="true">
    ${renderDrawing("forest-band")}
  </div>
  ${renderDrawing("forest-row")}
  ${renderDrawing("forest-side-left")}
  ${renderDrawing("forest-side-right")}
  <header class="screen-head">
    ${renderMasthead()}
  </header>
  <div class="screen-inner">
  <h2 class="choose-heading" id="${SETUP_HEADING_ID}" tabindex="-1" data-label="setup.stepGame">${renderWord("setup.stepGame")}</h2>
  <noscript><p>${renderWord("site.scripts")}</p></noscript>
  <form class="setup-form" id="setup-form" action="${HOME_PAGE}">
    <ul class="games">
${games.map((game) => renderGameCatalogueRow(game, words)).join("\n")}
      </ul>
  </form>
  </div>
</section>

`;
};
