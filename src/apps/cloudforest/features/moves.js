  // The pile is the point of origin for the throw and its suit choice.
  const NOTE_DURATION_TOKEN = '--snd-note';
  function openSuitChoice() {
    focusPlay($(SUITS_BUTTON,table));
    fromPile($('.name-suit',table));
  }
  // The suit choice unfolds from the centre card.
  function fromPile(el, from, duration = '--dur-open') {
    var pile = $(TOP_CARD, table), to = el.getBoundingClientRect();
    from ??= pile && pile.getClientRects().length ? pile.getBoundingClientRect() : null;
    if (!from || !from.width) {
      var tb = table.getBoundingClientRect(), w = px('--cw-pile');
      from = { left: tb.left + tb.width / 2 - w / 2, top: Math.max(tb.top, 0) + Math.min(tb.height, window.innerHeight) / 2 - w * DATA.layout.cardHeightShare / 2, width: w, height: w * DATA.layout.cardHeightShare };
    }
    var x = from.left + from.width / 2 - (to.left + to.width / 2), y = from.top + from.height / 2 - (to.top + to.height / 2), s = from.width / (to.width || 1);
    return animate(el, [
      { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + s + ') rotate(' + tok('--open-tilt') + ')', opacity: 0 },
      { transform: 'none', opacity: 1 }
    ], duration, '--e-out');
  }

  function openLastCardQuestion(landed) {
    return fromPile(questionWindow,landed,'--last-card-question-time');
  }

  function swapLastCardVerdict() {
    return animate($(QUESTION_BODY,questionWindow),[{opacity:0},{opacity:1}],'--last-card-verdict-time','--e-out');
  }

  function foldLastCardQuestion() {
    return animate(questionWindow,[{transform:'none',opacity:1},
      {transform:'scale(.9)',opacity:0}],'--last-card-fold-time','--e-out');
  }
