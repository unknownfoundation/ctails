// "Choose a game": the page's own firs (the band of the forest on a phone, the row along the foot and the groves in
// the margins wider), the large masthead and a card for each game.
import { SETUP_HEADING_ID, GAME_OPEN_CLASS } from "../consts/setup-markup.mjs";
import { SETUP_ID } from "../../../consts/page-markup.mjs";
export function renderGameCatalogueRow(
	{ gameId, dataGame, isUnavailable, seats, seatSources, rulesAddress },
	{ renderWord, renderWordSpan, use },
) {
	const key = "game.seats";
	const seatFill = JSON.stringify(seatSources);
	const description = "gamedescription." + gameId;
	const descriptionMarkup = renderWordSpan(description);
	const title = `<h3 id="gh-${gameId}" data-closed-set="cloudforest/rules#games[].game" data-closed-value="${dataGame}" data-label="game.${gameId}">${renderWord("game." + gameId)}</h3>`;
	const openButton = `<button class="${GAME_OPEN_CLASS}" type="button" data-game="${gameId}" aria-labelledby="gh-${gameId}" aria-describedby="gw-${gameId}" aria-haspopup="dialog"${isUnavailable ? " disabled" : ""}></button>`;
	const reason = isUnavailable
		? `<p class="g-reason" data-reason="owner-disabled">${renderWordSpan("offer.ownerDisabled")}</p>`
		: "";
	return `<li class="game${isUnavailable ? " is-off" : ""}" data-game="${gameId}">${use("gm-" + gameId, "g-mark", "focusable")}<div class="g-words">${title}<p class="g-how" id="gw-${gameId}">${descriptionMarkup}</p><p class="g-seats" data-label="${key}" data-label-fill='${seatFill}'>${renderWord(key, { min: seats.minimum, max: seats.maximum })}</p>${reason}</div>${openButton}<p class="g-acts"><a class="g-rules" href="${rulesAddress}" id="gr-${gameId}" aria-labelledby="gr-${gameId} gh-${gameId}" data-label="tool.rules">${renderWord("tool.rules")}</a></p></li>`;
}

export function renderGameChoice({
	firstGame,
	games,
	drawing,
	renderMasthead,
	...words
}) {
	const { renderWord } = words;
	return `<section class="screen setup" id="${SETUP_ID}" data-game="${firstGame}" aria-labelledby="${SETUP_HEADING_ID}">
  <div class="fband" aria-hidden="true">
    ${drawing("forest-band")}
  </div>
  ${drawing("forest-row")}
  ${drawing("forest-side-left")}
  ${drawing("forest-side-right")}
  <header class="screen-head">
    ${renderMasthead()}
  </header>
  <div class="screen-inner">
  <h2 class="choose-heading" id="${SETUP_HEADING_ID}" tabindex="-1" data-label="setup.stepGame">${renderWord("setup.stepGame")}</h2>
  <noscript><p>${renderWord("site.scripts")}</p></noscript>
  <form class="s-form" id="s-form" action="index.html">
    <ul class="games">
${games.map((game) => renderGameCatalogueRow(game, words)).join("\n")}
      </ul>
  </form>
  </div>
</section>

`;
}
