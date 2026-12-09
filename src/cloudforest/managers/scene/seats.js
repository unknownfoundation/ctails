  // the stump is drawn in a box of this size and stretched to the table, which squeezes its rings one way more than the other
  const LAYOUT_PROPERTY_PREFIX = '--';
  const PLATE_BOX='plate';
  const PX = 'px';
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
