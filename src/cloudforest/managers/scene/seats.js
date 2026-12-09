// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
  // ---------- seats ----------
  // the stump is drawn in a box of this size and stretched to the table, which squeezes its rings one way more than the other
  const LAYOUT_PROPERTY_PREFIX = '--';
  const PLATE_BOX='plate';
  const PX = 'px';
  // a length is written to a tenth of a pixel
  const TENTHS = 10;
  function mover() { return $(SEAT_IS_TURN, table) || seats[0]; }
  var handsOnPhone;
  function positionHands(t, phone, receivingSeat) {
    handsOnPhone=phone;
    const active = t.seats.map(row => row.id);
    const turn = phone && t.rules.game.handSize ? active.indexOf(receivingSeat ?? t.turnSeat) : 0;
    for (const el of seats) {
      const id = el.dataset.p, i = active.indexOf(id);
      const slot = i < 0 || turn < 1 ? id : active[(i - turn + active.length) % active.length];
      el.dataset.at = RING[Number(slot) - 1];
      el.hidden = i < 0;
    }
  }
  function findCentreContents(t) {
    const hasHand = Boolean(t.rules.game.handSize);
    const timer=hasHand;
    const deck=tableScene.deck.shown;
    const pile = tableScene.pileShown;
    return {deck,pile,timer};
  }
  function showTableCentre(t,canDraw) {
    const {deck,pile,timer} = findCentreContents(t);
    const showDeck=deck;
    const heap = $(HEAP,table);
    $(DECK_STACK,heap).hidden = !showDeck;
    const paintedPile=$(PILE,heap);
    if (paintedPile) paintedPile.hidden=!pile;
    $(TABLE_TIMER,heap).hidden = !timer;
    heap.hidden = !showDeck && !pile && !timer;
  }
  function toggleWaitingHand(button) {
    const seat = button.closest(SEAT);
    const open = seat.toggleAttribute('data-hand-open');
    button.setAttribute('aria-expanded',String(open));
    measureStackedHand($(HAND,seat));
  }
  function nameOf(seat) {
    return $(SEAT_NAME,seat).textContent;
  }
  function paintPortraitNames(seat, ids) {
    const portrait = $(SEAT_ANIMAL_NAME,seat);
    portrait.textContent = word('seat.portraits', {animals:word('review.animals.'+ids[0])});
    portrait.parentElement.replaceChildren(...wordParts('seat.withPortrait',{name:$$(SEAT_NAME,seat), portrait}));
  }
  // a name breaks only at a space; each word of a name stands in a span that does not break (.w)
  function setName(el, text) {
    el.textContent = '';
    text.split(' ').forEach(function (word, i) {
      if (i) el.appendChild(d.createTextNode(' '));
      var w = d.createElement('span'); w.className = 'w'; w.textContent = word; el.appendChild(w);
    });
  }
  function wrapNames() {
    $$('.who b, .draw b, .nm').forEach(function (el) {
      Array.prototype.slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType !== Node.TEXT_NODE || !n.textContent.trim()) return;
        var span = d.createElement('span'); setName(span, n.textContent.trim());
        el.replaceChild(span, n);
      });
    });
  }
  function placeLabel(place, shared) {
    const suffix = word('score.' + ['first','second','third','fourth'][place - 1]);
    return word(shared ? 'score.shared' : 'score.place',{count:place, suffix});
  }
  function scoreLine(el, score, fields = {}) {
    const pairs = Object.entries(score).map(([key,value]) => {
      const figure = d.createElement('b');
      figure.className = 'fig';
      figure.textContent = value;
      const pair = d.createElement('span');
      pair.className = 'sc';
      const label = key === STATE_RIGHT ? 'score.answerTotal' : 'score.' + key;
      pair.append(...wordParts(label, {...fields, step:figure, count:figure, result:word('score.right')}, value));
      return pair;
    });
    const parts = pairs.reduce((first,next) => {
      const between = d.createElement('span');
      between.className = 'vh';
      between.textContent = word('question.mark');
      return wordParts('score.list', {first, between, next});
    });
    el.replaceChildren(...[parts].flat());
  }
  // ---------- the table's places: features/table-layout.mjs answers, and the answer is written here once, as custom properties ----------
  var tableLayout = null;
  function inPixels(value) { return Math.round(value * TENTHS) / TENTHS + PX; }
  function setLengths(el, lengths) {
    for (const [name, value] of Object.entries(lengths)) el.style.setProperty(LAYOUT_PROPERTY_PREFIX + name, inPixels(value));
  }
  function setBox(el, name, rect) {
    setLengths(el, { [name + '-x']: rect.x, [name + '-y']: rect.y, [name + '-w']: rect.width, [name + '-h']: rect.height });
  }
  // Keep the cloud drawings at their own proportions as the stump stretches.
  function fitStumpClouds(stump) {
    const matrix = stump.getScreenCTM();
    if (!matrix) return;
    const horizontal = Math.hypot(matrix.a, matrix.b), vertical = Math.hypot(matrix.c, matrix.d);
    if (horizontal <= 0 || vertical <= 0) return;
    const scale = horizontal / vertical;
    // Keep the correction outside the use element so its authored placement and the shadow move with it.
    for (const cloud of $$('.moss > g', stump)) {
      const {y, height} = cloud.getBBox();
      const centre = y + height / 2;
      const lift = 'translate(0 ' + centre * (1 - scale) + ') scale(1 ' + scale + ')';
      cloud.setAttribute('transform', lift);
      cloud.style.removeProperty('visibility');
      if (!cloud.querySelector(REAR_CLOUD)) continue;
      const across = clearCloudShift(cloud.getBoundingClientRect());
      if (across === null) cloud.style.visibility = 'hidden';
      else if (across) cloud.setAttribute('transform', 'translate(' + across / horizontal + ' 0) ' + lift);
    }
  }
  // the rear cloud sits midway between the title and the top plate, or is left out (null) where there is no room
  function clearCloudShift(cloud) {
    const air = DATA.layout.air, meets = box => box.top < cloud.bottom && box.bottom > cloud.top, words = [];
    const walk = d.createTreeWalker($(TABLE_TITLE, table), NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      if (!walk.currentNode.textContent.trim() || !walk.currentNode.parentElement.checkVisibility()) continue;
      const range = d.createRange();
      range.selectNodeContents(walk.currentNode);
      words.push(range.getBoundingClientRect());
    }
    const plate = $('.seat[data-place="top"]:not([hidden]) ' + PLATE, table)?.getBoundingClientRect();
    const start = Math.max(-Infinity, ...words.filter(meets).map(box => box.right + air));
    const end = plate && meets(plate) ? plate.left - air : Infinity;
    if (cloud.left >= start && cloud.right <= end) return 0;
    if (!Number.isFinite(start + end) || end - start < cloud.width) return null;
    return (start + end - cloud.left - cloud.right) / 2;
  }
  function clearTableLayout() {
    for (const el of [table, ...seats, $(TABLE_CENTRE, table), $(TABLE_OWL_GROUP,table), ...$$(CRITTER, table)]) {
      for (const name of [...el.style]) if (name.startsWith(LAYOUT_PROPERTY_PREFIX)) el.style.removeProperty(name);
    }
    for (const el of seats) {
      el.removeAttribute('data-place');
      const hand = $(HAND, el);
      hand.removeAttribute('data-hand-scroll');
      hand.tabIndex = 0;
    }
    for (const el of $$(CRITTER, table)) el.removeAttribute('data-left-out');
  }
  function applySeatPlace(el, seat) {
    el.dataset.place = seat.at;
    setBox(el, PLATE_BOX, seat.plate);
    if (!seat.row) return;
    const { x, y, width, cardWidth, step, exposedWidth, isScrolling } = seat.row;
    setLengths(el, { 'row-x': x, 'row-y': y, 'row-w': width, 'row-step': step,
      'hand-card-width': cardWidth, 'hand-exposed-width': exposedWidth });
    const hand = $(HAND, el);
    hand.toggleAttribute('data-hand-scroll', isScrolling);
    // a row that scrolls is a region a keyboard reaches; one that does not is only its cards
    hand.tabIndex = isScrolling ? 0 : -1;
  }
  function measureStackedHand(hand) {
    const scrolls = hand.clientWidth > 0 && hand.scrollWidth > hand.clientWidth;
    hand.toggleAttribute('data-hand-scroll',scrolls);
    hand.tabIndex = scrolls ? 0 : -1;
  }
  function bindHandRail(hand) {
    let pointer, pressX, pressLeft;
    hand.addEventListener('pointerdown',event=>{
      if (event.pointerType!=='mouse' || event.button!==0 || !hand.hasAttribute('data-hand-scroll')) return;
      pointer=event.pointerId;
      pressX=event.clientX;
      pressLeft=hand.scrollLeft;
    });
    hand.addEventListener('pointermove',event=>{
      if (pointer!==event.pointerId || !event.buttons) return;
      const distance=event.clientX-pressX;
      if (!hand.hasPointerCapture(pointer)) {
        const threshold=parseFloat(getComputedStyle(root).fontSize)*parseFloat(tok('--s-2'));
        if (Math.abs(distance)<threshold) return;
        hand.setPointerCapture(pointer);
        hand.setAttribute('data-hand-drag','');
      }
      hand.scrollLeft=pressLeft-distance;
    });
    const release=()=>{
      pointer=undefined;
      hand.removeAttribute('data-hand-drag');
    };
    hand.addEventListener('pointerup',release);
    hand.addEventListener('pointercancel',release);
    hand.addEventListener('lostpointercapture',release);
    hand.addEventListener('dragstart',event=>{
      if (hand.hasAttribute('data-hand-scroll')) event.preventDefault();
    });
  }
  function applyCentre(layout) {
    const centre = $(TABLE_CENTRE, table);
    const objects = layout.centre;
    if (objects) {
      setBox(centre, 'deck', objects.deck);
      setBox(centre, 'lantern', objects.lantern);
      setBox(centre, 'pile', objects.pile);
      setLengths(centre, { 'label-h': DATA.layout.centre.labelHeight });
    }
    if (layout.board) {
      setBox(centre, 'board', layout.board);
      // the page lays the board's row from its rounded card and gap, so the row's width is summed from the same rounded parts:
      // a board rounded on its own can fall a tenth short of its cards and wrap the last of a row
      const rounded = value => Math.round(value * TENTHS) / TENTHS;
      const {columns, gap} = layout.board;
      setLengths(centre, { 'board-gap': gap, 'board-w': rounded(layout.cardWidth) * columns + rounded(gap) * (columns - 1) });
      table.style.setProperty('--flash-columns',layout.board.columns);
    }
  }
  function applyCreatures(layout) {
    for (const name of [CREATURE_OWL, CREATURE_HEDGEHOG, CREATURE_MUSHROOM]) {
      const el = $('.c-' + name, table), rect = layout.creatures[name];
      if (el.closest(TABLE_OWL_GROUP)) {
        el.toggleAttribute('data-left-out',!rect);
        if (rect) setLengths(el.closest(TABLE_OWL_GROUP), { 'critter-x': rect.x, 'critter-y': rect.y, 'critter-w': rect.width });
        continue;
      }
      el.toggleAttribute('data-left-out', !rect);
      if (rect) setLengths(el, { 'critter-x': rect.x, 'critter-y': rect.y, 'critter-w': rect.width });
    }
  }
  // the table's box also changes where its content grows (a phone), so the places follow the box and not the window alone
  var tableObserver = null, measuredWidth, measuredHeight;
  function layOutTable() {
    const t = playing && playing.table;
    const box = table.getBoundingClientRect();
    if (!t || !t.rules.game.handSize && t.game !== GAME.flash || !box.width) return;
    measuredWidth=box.width;
    measuredHeight=box.height;
    const stump = $('.stump', table);
    if (!tableObserver && typeof ResizeObserver === 'function') {
      tableObserver = new ResizeObserver(() => {
        const current=table.getBoundingClientRect();
        if (current.width!==measuredWidth || current.height!==measuredHeight) layOutTable();
        else fitStumpClouds(stump);
      });
      tableObserver.observe(table);
      tableObserver.observe(stump);
    }
    if (handsOnPhone!==narrow.matches) positionHands(t,narrow.matches);
    const active = t.seats.map(row => row.id);
    const {findSeatsKey,layoutTable,seatMeasurements}=window.ForestBoards.layout;
    const isStacked = narrow.matches || !DATA.layout.seatPlaces[findSeatsKey(active.length)];
    if (isStacked) {
      tableLayout = null;
      clearTableLayout();
    }
    // the seats' lengths below change the stump's size, so its clouds are fitted once the page has laid it out again
    requestAnimationFrame(() => fitStumpClouds(stump));
    if (t.game===GAME.flash) {
      const {phoneColumns,columns,phoneGap,gap}=DATA.layout.games.flash.board;
      table.style.setProperty('--flash-columns',isStacked ? phoneColumns : columns);
      table.style.setProperty('--flash-gap',inPixels(isStacked ? phoneGap : gap));
    }
    if (isStacked) {
      table.style.setProperty('--table-title-bottom',inPixels($(TABLE_TITLE,table).getBoundingClientRect().bottom+window.scrollY));
      const gameLayout=DATA.layout.games[t.game];
      const width=gameLayout?.board?.phoneCardWidth ?? gameLayout?.phoneCardWidth ?? DATA.layout.hand.phoneWidth;
      table.style.setProperty('--table-hand-width', inPixels(width));
      seats.filter(seat=>!seat.hidden).forEach(seat=>measureStackedHand($(HAND,seat)));
      light();
      return;
    }
    const hands=active.map(id=>$$(HAND_LI,playSeat(id)).filter(li=>!li.matches(RETIRED_HAND_CARDS)));
    lightSeatOrder = active;
    const options={game:t.game,seatCount:active.length,box:{width:box.width,height:box.height},
      // the opening deal lays every hand at the waiting size; the hand in turn grows when the lights come up after it
      turn:table.hasAttribute(OPENING_DEAL) ? -1 : active.indexOf(mover().dataset.p),counts:hands.map(hand=>hand.length),hands:hands.map(hand=>hand.map(li=>li.dataset.card)),screenClass:root.dataset.screenClass,
      boardPlaces:t.game===GAME.flash?t.zones.laid.length:undefined};
    tableLayout=layoutTable(DATA.layout,options);
    table.style.setProperty('--table-hand-width', inPixels(tableLayout.cardWidth));
    const placeSeats=()=>active.forEach((id,index)=>applySeatPlace(playSeat(id),tableLayout.seats[index]));
    placeSeats();
    if (t.game!==GAME.flash && options.screenClass!==DATA.layout.screenBounds.tablet.name) {
      tableLayout=layoutTable(DATA.layout,{...options,...seatMeasurements(active.map(playSeat),hands)});
      placeSeats();
    }
    if ((reviewing || reviewSetup) && tableLayout.problems.length) console.warn('Table layout',tableLayout.problems);
    hands.forEach((hand,index)=>hand.forEach((li,i)=>{
      const pose=tableLayout.seats[index].row.poses[i];
      li.style.setProperty('--hand-turn',pose.rotate+'deg');
      setLengths(li,{'hand-shift':pose.dx,'hand-drop':pose.dy});
    }));
    applyCentre(tableLayout);
    applyCreatures(tableLayout);
    light();
  }
  // a pool of light rests on a box in the table's own pixels. It neither travels nor fades: where a turn passes, it goes out at
  // the seat that has finished in the same moment it comes on at the next
  var lightSeatOrder = [];
  function shapeLight(ellipse, {x,y,width,height}) {
    for (const [name,value] of Object.entries({cx:x,cy:y,rx:width/2,ry:height/2})) ellipse.setAttribute(name,value);
  }
  function shadeLantern(bounds,light) {
    shapeLight($('.shade-lantern',table), {x:light.left+light.width/2-bounds.left,y:light.top+light.height/2-bounds.top,
      width:light.width,height:light.height});
  }
  function applyLight(pool, target) {
    shapeLight($('.shade-hand',table),target);
    pool.style.setProperty('--lx', inPixels(target.x));
    pool.style.setProperty('--ly', inPixels(target.y));
    pool.style.setProperty('--turn-light-w', inPixels(target.width));
    pool.style.setProperty('--turn-light-h', inPixels(target.height));
  }
  // while a played card flies, the light stays as it stood when it was pressed; it moves on when the card has landed
  let holdTurnLight = false;
  function freezeTurnLight() { holdTurnLight = true; }
  // The row of cards at rest, as the table's layout plans it. The hand's own box also keeps room for a lifted card and for the
  // cards' shadow, which no light follows; a card tilts about its middle, so the row stands around the middle of the cards' boxes.
  function findCardRow(hand, bounds) {
    const cards = $$(HAND_LI,hand).filter(li => !li.matches(RETIRED_HAND_CARDS)).map(li => li.getBoundingClientRect());
    const {left,top,width,height:handHeight} = hand.getBoundingClientRect();
    if (!cards.length) return {x:left-bounds.left,y:top-bounds.top,width,height:handHeight};
    const height = $(CARD,hand).offsetHeight;
    const middle = (Math.min(...cards.map(card => card.top)) + Math.max(...cards.map(card => card.bottom))) / 2;
    return {x:left-bounds.left,y:middle-height/2-bounds.top,width,height};
  }
  // The one rule of the table's light, for every game: the seat in turn has a pool, bright when its own cards are to be
  // pressed and dim when they wait; every other place a press is wanted (another hand, the deck) has a bright pool of its
  // own. While the card a finished turn took flies to its hand, that hand alone is lit, bright, until the card lands; then
  // its light goes out in the moment the next seat's comes on.
  function light() {
    const seat = mover(), box = table.getBoundingClientRect();
    if (!box.width || !table.hasAttribute('data-hand-table')) return;
    shadeLantern(box,$('.glow',table).getBoundingClientRect());
    if (holdTurnLight) return;
    const scene = tableScene?.lights ?? {actor:seat.dataset.p,seats:[],deck:false};
    const receiving = scene.actor && scene.actor !== seat.dataset.p;
    const wanted = receiving ? {actor:seat.dataset.p,seats:[seat.dataset.p],deck:false} : scene;
    const pool = $(TURN_LIGHT,table);
    pool.toggleAttribute('data-dim',!wanted.seats.includes(seat.dataset.p));
    if (!tableLayout) {
      // a stacked table has no layout model, so each pool is shaped from the row of cards or the deck as the page lays them
      const spot = row => window.ForestBoards.layout.handSpotlight(DATA.layout.turnLight,row);
      const rowOf = id => {
        const hand = $(HAND,playSeat(id));
        return hand && !hand.hidden ? findCardRow(hand,box) : null;
      };
      const pools = wanted.seats.filter(id => id !== seat.dataset.p).flatMap(id => {
        const row = rowOf(id);
        return row ? [{key:'hand:'+id,bright:true,...spot(row)}] : [];
      });
      const stack = wanted.deck ? $(FRONT_STACK,table)?.getBoundingClientRect() : null;
      if (stack) pools.push({key:'deck',bright:true,...window.ForestBoards.layout.deckSpotlight(DATA.layout,{x:stack.left-box.left,y:stack.top-box.top,width:stack.width})});
      paintActionLights(pools);
      const own = rowOf(seat.dataset.p);
      if (own) applyLight(pool,spot(own));
      return;
    }
    const index = id => lightSeatOrder.indexOf(id);
    const pools = window.ForestBoards.layout.tableLights(DATA.layout,tableLayout,
      {actor:index(seat.dataset.p),seats:wanted.seats.map(index).filter(at => at >= 0),deck:wanted.deck});
    const own = 'hand:'+index(seat.dataset.p);
    const target = pools.find(row => row.key === own) ?? tableLayout.turnLight;
    paintActionLights(pools.filter(row => row.key !== own));
    if (target) applyLight(pool,target);
  }
  // each pool besides the turn's lies where a press is wanted: it comes on at a new place and is removed from a place left
  function paintActionLights(pools) {
    const layer = $('.action-lights',table), holes = $('.shade-actions',table);
    if (!layer || !holes) return;
    const kept = new Set(pools.map(row => row.key));
    for (const old of [...layer.children]) if (!kept.has(old.dataset.key)) old.remove();
    for (const old of [...holes.children]) if (!kept.has(old.dataset.key)) old.remove();
    for (const row of pools) {
      let glow = [...layer.children].find(node => node.dataset.key === row.key);
      let hole = [...holes.children].find(node => node.dataset.key === row.key);
      if (!glow) {
        glow = d.createElement('div');
        glow.className = 'action-light';
        glow.dataset.key = row.key;
        layer.append(glow);
      }
      if (!hole) {
        hole = d.createElementNS('http://www.w3.org/2000/svg','ellipse');
        hole.setAttribute('class','shade-action');
        hole.setAttribute('fill','black');
        hole.dataset.key = row.key;
        holes.append(hole);
      }
      shapeLight(hole,row);
      glow.style.setProperty('--lx', inPixels(row.x));
      glow.style.setProperty('--ly', inPixels(row.y));
      glow.style.setProperty('--turn-light-w', inPixels(row.width));
      glow.style.setProperty('--turn-light-h', inPixels(row.height));
    }
  }
