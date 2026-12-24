// "Choose a game": the page's own firs (the band of the forest on a phone, the row along the foot and the groves in
// the margins wider), the large masthead and a card for each game.
export function renderGameCatalogueRow(
	{ gameId, dataGame, isUnavailable, seats, seatSources, rulesHref },
	{ T, wordSpan, use },
) {
	const key = "game.seats";
	const seatFill = JSON.stringify(seatSources);
	const description = "gamedescription." + gameId;
	const descriptionMarkup = wordSpan(description);
	const title = `<h3 id="gh-${gameId}" data-closed-set="cloudforest/rules#games[].game" data-closed-value="${dataGame}" data-label="game.${gameId}">${T("game." + gameId)}</h3>`;
	const openButton = `<button class="g-open" type="button" data-game="${gameId}" aria-labelledby="gh-${gameId}" aria-describedby="gw-${gameId}" aria-haspopup="dialog"${isUnavailable ? " disabled" : ""}></button>`;
	const reason = isUnavailable
		? `<p class="g-reason" data-reason="owner-disabled">${wordSpan("offer.ownerDisabled")}</p>`
		: "";
	return `<li class="game${isUnavailable ? " is-off" : ""}" data-game="${gameId}">${use("gm-" + gameId, "g-mark", "focusable")}<div class="g-words">${title}<p class="g-how" id="gw-${gameId}">${descriptionMarkup}</p><p class="g-seats" data-label="${key}" data-label-fill='${seatFill}'>${T(key, { min: seats.minimum, max: seats.maximum })}</p>${reason}</div>${openButton}<p class="g-acts"><a class="g-rules" href="${rulesHref}" id="gr-${gameId}" aria-labelledby="gr-${gameId} gh-${gameId}" data-label="tool.rules">${T("tool.rules")}</a></p></li>`;
}

export function renderGameChoice({
	firstGame,
	games,
	drawing,
	renderMasthead,
	...words
}) {
	const { T } = words;
	return `<section class="screen setup" id="setup" data-game="${firstGame}" aria-labelledby="setup-h">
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
  <h2 class="choose-heading" id="setup-h" tabindex="-1" data-label="setup.stepGame">${T("setup.stepGame")}</h2>
  <noscript><p>${T("site.scripts")}</p></noscript>
  <form class="s-form" id="s-form" action="index.html">
    <ul class="games">
${games.map((game) => renderGameCatalogueRow(game, words)).join("\n")}
      </ul>
  </form>
  </div>
</section>

`;
}
