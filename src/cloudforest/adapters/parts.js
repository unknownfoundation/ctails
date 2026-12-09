  // Parts are checked by the family loader and applied only to the view that requested them.
  var loader = window.FamilyParts.start({ base: 'parts/' });
  var decks = new Map();
  var tableStyles;
  class ForestPartError extends Error {}

  async function part(name) {
    const result = await loader.retry(name);
    if (result.state !== 'ready') throw new ForestPartError(result.reason);
    return result.content;
  }

  function showForestNotice(key, owner, retry) {
    familyNotices.show({ owner, words: word(key), label: key, retry });
  }

  function showPartError(error, owner, retry) {
    if (!(error instanceof ForestPartError)) return showGameProblem(error);
    console.error(error);
    showForestNotice('notice.part', owner, retry);
  }

  function reloadGame() { location.reload(); }

  function showGameProblem(error) {
    console.error(error);
    showForestNotice('notice.problem', reloadGame, reloadGame);
  }

  function styleTable() {
    if (!tableStyles) tableStyles = new Promise(function (resolve, reject) {
      var sheet = d.createElement('link');
      sheet.rel = 'stylesheet';
      sheet.href = 'table.css';
      sheet.onload = resolve;
      sheet.onerror = function () {
        sheet.remove();
        tableStyles = null;
        reject(new ForestPartError('table.css did not load'));
      };
      d.getElementById('table-style-end').before(sheet);
    });
    return tableStyles;
  }
  async function loadDecks(ids) {
    await Promise.all(ids.filter(id => !decks.has(id)).map(async id => {
      var cards = await part('deck-' + id);
      decks.set(id, cards.map(card => ({...card, area:id})));
    }));
  }
  function setupAreas() {
    var asked = address.get(PARAM_AREAS);
    if (asked !== null) return asked.split(',').filter(id => populatedAreas.includes(id));
    return populatedAreas;
  }
  async function loadTable(g) {
    const [base, question] = await Promise.all([tableResources(), part('game-last-card'), styleTable()]);
    table.innerHTML = base.board + base.cover;
    if (!questionWindow) {
      table.insertAdjacentHTML('beforeend',question.markup);
      questionWindow = d.getElementById('question-window');
      questionTimer = question.pieces.timer;
    }
    // the window's controls come in the focus order before the table's three buttons
    $(TABLE_TOOLS,table).before(questionWindow);
    const centre = $(TABLE_CENTRE,table);
    if (g===GAME.collect || !DATA.offers[g].handSize) {
      const panel = d.createElement('section');
      panel.className = 'g g-'+g;
      panel.dataset.g = g;
      centre.append(panel);
    }
    table.setAttribute('aria-labelledby', PAGE_HEADING);
    seats = $$(SEAT, table);
    seats.forEach(seat=>bindHandRail($(HAND,seat)));
    lantern = $('.heap .lantern', table);
    pauseB = d.getElementById('pause');
    lampB = d.getElementById('lamp');
    bindPauseCover();
    say = d.getElementById('say');
    $$(DATA_LABEL, table).forEach(readWord);
    bindCreatures();
  }
  var tableArtReady = false;
  async function tableResources() {
    const [base] = await Promise.all([part('table'),styleTable()]);
    if (!tableArtReady) {
      main.insertAdjacentHTML('beforebegin',base.art);
      Object.assign(WORDS,base.words);
      tableArtReady = true;
    }
    return base;
  }
  async function loadEnd() {
    var [result] = await Promise.all([part('end'), styleTable()]);
    main.insertAdjacentHTML('beforeend', result.markup);
    endDrawings = result.drawings;
    end = main.lastElementChild;
    $$(DATA_LABEL, end).forEach(readWord);
  }
