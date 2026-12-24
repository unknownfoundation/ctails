// Give the rules sheet its game identity and a link back to the game's page.
export const renderRulesHeading = (
	game,
	{ renderWord, use },
) => `<main id="main" class="sheet" data-engine="${game}">
  <header class="sheet-head">
    <div class="title">
      <h1 data-label="game.${game}">${renderWord(`game.${game}`)}</h1>
    </div>
    <a class="action-button tool wood rules-back" href="index.html"><span>${use("icon-back")}<span class="tool-word" data-label="common.back">${renderWord("common.back")}</span></span></a>
  </header>
`;
