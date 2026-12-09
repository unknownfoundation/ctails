// The setup footer keeps the actions in reach while the choices scroll.
  var NEEDS = DATA.offers;
  var REM = 'rem';
  var setEl = d.getElementById('set');
  const REVIEW_SETUP_SEED=0;
  const portraitChoices=d.getElementById('portrait-choices');
  const portraitOptions=portraitChoices ? $$(PORTRAIT_OPTION,portraitChoices) : [];
  let portraitOpener=null;
  function closePortraitChoices(restoreFocus=false) {
    if (!portraitOpener) return;
    portraitChoices.hidden=true;
    portraitOpener.setAttribute('aria-expanded','false');
    if (restoreFocus) focusQuiet(portraitOpener);
    portraitOpener=null;
  }
  function showPortraitChoices(opener) {
    const wasOpen=portraitOpener===opener;
    closePortraitChoices();
    if (wasOpen) return;
    const current=$('img',opener).dataset.animal;
    const assigned=$$(DRAW_ANIMAL_IMG,setEl).slice(0,Number(chosen(PARAM_SEATS))).map(image=>image.dataset.animal);
    for (const option of portraitOptions) {
      const animal=option.dataset.portrait;
      const owner=assigned.indexOf(animal)+1;
      const selected=animal===current;
      const held=Boolean(owner && !selected);
      const label=word('review.animals.'+animal);
      option.disabled=held;
      option.setAttribute('aria-pressed',String(selected));
      option.setAttribute('aria-label',held ? word('setup.portraitHeld',{animal:label,count:owner}) : label);
      $('.portrait-owner',option).textContent=held ? owner : '';
    }
    portraitOpener=opener;
    opener.setAttribute('aria-expanded','true');
    opener.closest('li').append(portraitChoices);
    portraitChoices.hidden=false;
    const selected=portraitChoices.querySelector('[aria-pressed="true"]');
    selected.focus();
  }
  function listAvailableSeatNames(names,placeholder,taken) {
    return names.filter(name=>name!==placeholder && !taken.includes(name));
  }
  function cappedSeatName(name) {
    return seatName(name,DATA.shared.seatNames.maximumCharacters);
  }
  var setupPrompt;
  let setupPresentationRandom;
  function drawSetupPresentation() {
    setupPresentationRandom ??= seeded(reviewSetup ? REVIEW_SETUP_SEED : crypto.getRandomValues(new Uint32Array(1))[0]);
    return setupPresentationRandom();
  }
  function paintSetupPrompt(key,detail='') {
    setupPrompt=chooseOwlPrompt(setupPrompt,{key,variants:DATA.shared.owlVariants,random:drawSetupPresentation});
    const target=$('.setup-owl',setEl);
    target.textContent=[DATA.shared.owlVariants[key][setupPrompt.index],detail].filter(Boolean).join(' ');
  }
  function chosen(name) { var i = $('input[name="' + name + '"]:checked'); return i ? i.value : ''; }
  function setupSeconds() { return Number(chosen('timer')); }
  function setupDecks() { return Number(chosen('decks')); }
  // the way chosen in the group "Answers", for a game that has two
  function waySaid() { return !!setEl && !!setEl.dataset.ways && chosen('answers') === ANSWERS_ALOUD; }
  function setSeats(v) {
    if (!setEl) return;
    if (setEl.dataset.seats!==v) closePortraitChoices();
    setEl.dataset.seats = v;
    // the stump's animals are the players' list in its order, round the table from the bottom
    const used=new Set();
    $$(DRAW_ANIMAL_IMG,setEl).forEach((image,index)=>{
      if (index<Number(v)) {
        if (used.has(image.dataset.animal)) choosePortrait(image,portraitOptions.find(option=>!used.has(option.dataset.portrait)).dataset.portrait);
        used.add(image.dataset.animal);
      }
      $('.ring .at-'+RING[index],setEl).src=image.src;
    });
  }
  // "Your table" offers only the seat counts the chosen game allows; nothing disabled is drawn. The dialog's head
  // wears the chosen game's mark and name.
  function setGame(g,replay) {
    if (!setEl || !NEEDS[g]) return;
    var rule = DATA.offers[g], allow = rule.seats.map(String);
    setEl.dataset.game = g; if (setup) setup.dataset.game = g;
    if (rule.ways.length > 1) setEl.dataset.ways = rule.ways.join(' '); else delete setEl.dataset.ways;
    $('.set-mark use', setEl).setAttribute('href', '#gm-' + g);
    var nm = $('.set-game', setEl); nm.textContent = gameName(g); nm.dataset.label = 'game.' + g;
    $$('input[name="' + PARAM_SEATS + '"]', setEl).forEach(function (i) { i.closest(SET_CHOICE).hidden = allow.indexOf(i.value) < 0; });
    restoreSettings(g,allow,replay);
    setSeats(chosen(PARAM_SEATS));
    areasLine();
  }
  // The page slides as focus moves to its heading. The footer stays outside the scrolling choices.
  var setOpener = null;
  function pages() { return ['1', '2']; }
  function page(n, move) {
    var list = pages();
    n = list.indexOf(String(n)) >= 0 ? String(n) : '1';
    var was = setEl.dataset.page || '1', at = list.indexOf(n), from = list.indexOf(was);
    closePortraitChoices();
    if (n !== was) familyNotices.withdraw(startGame);
    setEl.dataset.page = n;
    $(SET_NEXT,setEl).hidden = n==='2';
    d.getElementById(START).hidden = n!=='2';
    if (n === '2') areasLine();
    else paintSetupPrompt('setup.ready');
    $('.set-of', setEl).textContent = word('set.page', { count: at + 1 }) + ' ' + word('set.of', { count: list.length });
    setEl.classList.remove('m-fwd', 'm-back'); void setEl.offsetWidth;
    if (move && n !== was) setEl.classList.add(at > from ? 'm-fwd' : 'm-back');
    $('.set-pages', setEl).scrollTop = 0;
    if (move) { focusQuiet(d.getElementById('pg' + n + '-h')); play('choose'); }
  }
  // the page before or after the one shown (`by` -1 or 1), held at the ends
  function pageBy(by) { var list = pages(), i = list.indexOf(setEl.dataset.page || '1') + by; return list[Math.max(0, Math.min(list.length - 1, i))]; }
  // The chosen card opens the settings in a modal dialog.
  function openSet(n, from) {
    if (!setEl || about?.open) return;
    areasLine();
    setOpener = from || d.activeElement;
    setEl.hidden = false;
    setEl.showModal();
    page(n);
    focusQuiet(d.getElementById('set-h'));
    play('sheet');
  }
  function gameCard(g) { return $('.game[data-game="' + g + '"] .g-open', setup); }
  function closeSet(quiet) {
    if (!setEl || setEl.hidden) return;
    closePortraitChoices();
    familyNotices.withdraw(loadDecks);
    familyNotices.withdraw(startGame);
    setEl.close();
    setEl.hidden = true;
    if (!quiet) play('sheet');
    var back = setOpener && setOpener.isConnected && setOpener !== d.body ? setOpener : gameCard(setEl.dataset.game);
    giveBack(back);
  }
  function px(name) { var v = tok(name); return v.slice(-REM.length) === REM ? parseFloat(v) * parseFloat(getComputedStyle(root).fontSize) : parseFloat(v); }
  function choosePortrait(img, animal) {
    img.dataset.animal = animal;
    img.src = '../family/animals/' + animal + '.svg';
  }
  let selection = 0;
  let gameSelection = null;
  if (setup) {
    setup.addEventListener('click', event => {
      const opener = event.target.closest('.g-open');
      if (!opener) return;
      const request = ++selection;
      const game = opener.dataset.game;
      const areas = setupAreas();
      familyNotices.withdraw(gameSelection);
      familyNotices.withdraw(openAddress);
      if (soundOn) audio();
      const openGame = async () => {
        if (request !== selection) return;
        await Promise.all([loadDecks(areas), styleTable(), loadAnswerIndex()]);
        if (request !== selection) return;
        setGame(game);
        openSet(1, opener);
      };
      gameSelection = openGame;
      openGame().catch(error => {
        if (request === selection) showPartError(error, openGame, openGame);
      });
    });
  }
  if (setEl) {
    $$(DRAW_ANIMAL_IMG,setEl).forEach(image=>{ image.dataset.defaultAnimal=image.dataset.animal; });
    setEl.addEventListener('change',event=>{
      familyNotices.withdraw(startGame);
      if (event.target.matches(NAME_IN)) preferences.remember($$(NAME_IN,setEl).map(field=>field.value));
    });
    $$('input[name="' + PARAM_SEATS + '"], input[name="timer"], input[name="answers"]', setEl).forEach(function (r) {
      r.addEventListener('change', function () { setSeats(chosen(PARAM_SEATS)); });
    });
    function previousSetup() {
      if (setEl.dataset.page === '2') return page(pageBy(-1), true);
      closeSet();
    }
    setEl.addEventListener('cancel', event => {
      event.preventDefault();
      if (portraitOpener) closePortraitChoices(true);
      else previousSetup();
    });
    setEl.addEventListener('click', function (e) {
      if (outsideSheet(e,setEl)) return closeSet();
      if (e.target.closest('.set-back')) previousSetup();
      else if (e.target.closest(SET_NEXT)) page(pageBy(1), true);
    });
    var pool = (setEl.dataset.names || '').split('|').filter(Boolean);
    for (const opener of $$('.draw-animal',setEl)) opener.addEventListener('click',()=>showPortraitChoices(opener));
    portraitChoices?.addEventListener('click',event=>{
      const option=event.target.closest(PORTRAIT_OPTION);
      if (!option || option.disabled) return;
      choosePortrait($('img',portraitOpener),option.dataset.portrait);
      closePortraitChoices(true);
      play('pick');
      setSeats(chosen(PARAM_SEATS));
      areasLine();
    });
    // a player's name is a field, empty at first: the drawn name stands in it as its placeholder, and a field left
    // empty means the seat takes the name shown; what is typed replaces it; Enter keeps it and moves on; the badge at its
    // end draws another name into the placeholder and clears what was typed
    var nameOfRow = function (input) { return input.value.trim() || input.placeholder; };
    var named = function (input) {
      var li = input.closest('li'), n = nameOfRow(input);
      // the animal's button names its player; the badge's button says whose name it draws again
      var a = $('.draw-animal .vh', li); if (a) a.textContent = word('setup.drawAnimal', { name: n });
      var s = $('.draw-name .nm-say', li); if (s) s.textContent = n;
    };
    var suggestName = function (input) {
      const taken=$$(NAME_IN,setEl).filter(field=>field!==input).map(nameOfRow);
      const choices=listAvailableSeatNames(pool,input.placeholder,taken);
      input.placeholder=choices[Math.floor(drawSetupPresentation()*choices.length)];
    };
    function draw(input) {
      suggestName(input);
      input.value='';
      named(input);
    }
    $$(NAME_IN, setEl).forEach(function (input) {
      input.addEventListener('input', function () { input.value = input.value.replace(/[\r\n]+/g, ' '); named(input); });
      input.addEventListener('blur', function () { input.value = cappedSeatName(input.value); named(input); });
    });
    // Enter in a player's field: the next player's field, else the next control after this row
    onKey('nextField', function (e) {
      var input = e.target;
      if (e.key !== 'Enter' || !input.matches || !input.matches(NAME_IN) || !setEl.contains(input)) return;
      e.preventDefault();
      var seen = function (el) { return el.getClientRects().length > 0 && !el.disabled; };
      var row = input.closest('li'), all = $$(NAME_IN, setEl).filter(seen), nextField = all[all.indexOf(input) + 1];
      var after = nextField || $$('button, a[href], input', setEl).filter(function (el) {
        return seen(el) && (row.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && !row.contains(el);
      })[0];
      if (after) after.focus();
    });
    $$('.draw-name', setEl).forEach(function (b) {
      b.addEventListener('click', function () {
        draw($(NAME_IN, b.parentElement));
        play('pick');
      });
    });
  }

