  // ---------- the page's title follows the screen: "Choose a game", the game on the stump, or its end ----------
  function titleNow() {
    var screenNow = main.dataset.screen;
    var g = (screenNow === 'setup' ? setEl?.dataset.game : screenNow === 'end' ? end?.dataset.game : table.dataset.game) || GAME_LAST_CARD;
    var t = screenNow === 'setup' ? word('setup.stepGame') : screenNow === 'end' ? gameName(g) : word('site.title', { game: gameName(g) });
    d.title = word('site.tabTitle', {title:t, site:word('site.name')});
  }
  new MutationObserver(titleNow).observe(main, { attributes: true, attributeFilter: ['data-screen'] });
  titleNow();
