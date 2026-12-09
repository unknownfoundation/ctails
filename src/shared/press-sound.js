// The family's press, for a product with no sound of its own (Cloud Soup, Cloud Sunset), and the bar's sound switch
// made real. scripts/build/sound.mjs sets it after the family's sound (features/sound.js, its `play`, `set` and `on`)
// and the family's config/sounds.json, into family/sound/press.js.
//
// The family has two sounds for a press:
//   the soft press  everything of the interface: a button, a window opened and closed, a filter, a row of the side
//                   column, a tile, a row that opens: 60 ms of noise falling to nothing, band-passed at 2000 Hz
//                   (Q 1), its peak 0.11 of full scale after 6 ms, through a gentle limiter (Cloud Forest's "sheet").
//   the card's tick a choice inside a game or a quiz (a game's card, a quiz in the list, an answer): Cloud Forest's
//                   and Cloud Balloon's own code plays it. Cloud Soup and Cloud Sunset have no play, so none here.
//
// A control: a button, a summary, a switch or a choice, a link that stays on this page (href="#…"), and anything a
// page marks data-press (a row that opens at a press anywhere on its head). Silent: a link that leaves the page, the
// bar's links to another product, a disabled control, and a drag that ends as a selection of text. The bar's switch
// speaks as it is turned on, and is silent as it is turned off.
// window.FamilySound.press() for a page's own script.
const PRESS = 'press';
const CONTROL = 'button, summary, [role="button"], [role="tab"], [role="switch"], input[type="checkbox"], input[type="radio"], select, a[href^="#"], [data-press]';
const press = () => play(PRESS);

document.addEventListener('click', function (e) {
  const t = e.target instanceof Element ? e.target : null;
  if (!t) return;
  if (t.closest(SWITCH)) { set(!on); press(); return; }
  const c = t.closest(CONTROL);
  if (!c || c.closest('.fam') || c.target === '_blank' || c.disabled || c.getAttribute('aria-disabled') === 'true') return;
  const sel = window.getSelection ? window.getSelection() : null;
  if (e.detail > 0 && sel && String(sel).length && c.contains(sel.anchorNode)) return;   // a selection, not a press
  press();
}, true);

sound.press = press;
