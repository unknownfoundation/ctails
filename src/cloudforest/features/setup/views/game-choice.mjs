// "Choose a game": the page's own firs (the band of the forest on a phone, the row along the foot and the groves in
// the margins wider), the large masthead and a card for each game.
import { T, wordSpan } from "../../../pages/locales.mjs";
import { drawing, use } from "../../../pages/drawings.mjs";
import { CONFIG } from "../../../pages/page-settings.mjs";
import {
	forest,
	ruleBook,
	prepareGameCatalogueRow,
} from "../../../pages/page-data.mjs";
import { buildGameRuleSource } from "../../rules/views/rule-fields.mjs";
import { renderLargeMasthead } from "../../../pages/masthead.mjs";
import { resolveRulesFileName } from "../../rules/views/rules.mjs";

export function renderGameCatalogueRow(gameId, book, cards = forest.cards) {
	const { dataGame, isUnavailable, seats } = prepareGameCatalogueRow(
		gameId,
		book,
		cards,
	);
	const key = "game.seats";
	const seatFill = JSON.stringify({
		min: buildGameRuleSource(gameId, "seatRange.minimum"),
		max: buildGameRuleSource(gameId, "seatRange.maximum"),
	});
	const description = "gamedescription." + gameId;
	const descriptionMarkup = wordSpan(description);
	const title = `<h3 id="gh-${gameId}" data-closed-set="cloudforest/rules#games[].game" data-closed-value="${dataGame}" data-label="game.${gameId}">${T("game." + gameId)}</h3>`;
	const openButton = `<button class="g-open" type="button" data-game="${gameId}" aria-labelledby="gh-${gameId}" aria-describedby="gw-${gameId}" aria-haspopup="dialog"${isUnavailable ? " disabled" : ""}></button>`;
	const reason = isUnavailable
		? `<p class="g-reason" data-reason="owner-disabled">${wordSpan("offer.ownerDisabled")}</p>`
		: "";
	return `<li class="game${isUnavailable ? " is-off" : ""}" data-game="${gameId}">${use("gm-" + gameId, "g-mark", "focusable")}<div class="g-words">${title}<p class="g-how" id="gw-${gameId}">${descriptionMarkup}</p><p class="g-seats" data-label="${key}" data-label-fill='${seatFill}'>${T(key, { min: seats.minimum, max: seats.maximum })}</p>${reason}</div>${openButton}<p class="g-acts"><a class="g-rules" href="${resolveRulesFileName(gameId)}" id="gr-${gameId}" aria-labelledby="gr-${gameId} gh-${gameId}" data-label="tool.rules">${T("tool.rules")}</a></p></li>`;
}

export function renderGameChoice(logosFolder, book = ruleBook) {
	return `<section class="screen setup" id="setup" data-game="${CONFIG.firstGame}" aria-labelledby="setup-h">
  <div class="fband" aria-hidden="true">
    ${drawing("forest-band")}
  </div>
  ${drawing("forest-row")}
  ${drawing("forest-side-left")}
  ${drawing("forest-side-right")}
  <header class="screen-head">
    ${renderLargeMasthead(logosFolder)}
  </header>
  <div class="screen-inner">
  <h2 class="choose-heading" id="setup-h" tabindex="-1" data-label="setup.stepGame">${T("setup.stepGame")}</h2>
  <noscript><p>${T("site.scripts")}</p></noscript>
  <form class="s-form" id="s-form" action="index.html">
    <ul class="games">
${CONFIG.games.map((id) => renderGameCatalogueRow(id, book)).join("\n")}
      </ul>
  </form>
  </div>
</section>

`;
}
