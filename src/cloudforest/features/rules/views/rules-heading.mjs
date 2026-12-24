// Give the rules sheet its game identity and a link back to the game's page.
import { HOME_PAGE } from "../../../consts/resource-addresses.mjs";
import { RULES_BACK_CLASS } from "../consts/rules-markup.mjs";

export const renderRulesHeading = (
	game,
	{ renderWord, use },
) => `<main id="main" class="sheet" data-game="${game}">
  <header class="sheet-head">
    <div class="title">
      <h1 data-label="game.${game}">${renderWord(`game.${game}`)}</h1>
    </div>
    <a class="action-button tool wood ${RULES_BACK_CLASS}" href="${HOME_PAGE}"><span>${use("icon-back")}<span class="tool-word" data-label="common.back">${renderWord("common.back")}</span></span></a>
  </header>
`;
