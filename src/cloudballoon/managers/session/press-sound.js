  // ---------- sound: the bar's sound switch turns it on or off for the whole family; every press of a control ticks ----------
  // the switch is one for the four products, kept by the family's sound (sound.js, under the family's key), so the quiz
  // opens as the last page was left, and leaves its own choice for the next
  // a control: a button, a summary, a row or a link drawn as a button; a link that leaves the page is silent
  const CONTROL = 'button, summary, input[type="radio"], a.btn';
  $('.fam-sound').addEventListener('click', () => sound.set(!sound.isOn()));
  document.addEventListener('click', (e) => {
    const c = e.target.closest(CONTROL);
    if (!c || c.closest(FAM) || c.target === '_blank' || c.getAttribute('aria-disabled') === 'true') return;
    const sel = getSelection();
    if (e.detail > 0 && String(sel).length && c.contains(sel.anchorNode)) return;   // a selection, not a press
    // the family's two sounds for a press: the card's tick for a choice inside the quiz (a quiz in the list, an
    // answer), the soft press for everything else of the interface
    sound.play(c.matches('.qz, .choice') ? 'choose' : 'soft');
  }, true);
