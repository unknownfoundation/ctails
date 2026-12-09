  // marks a table left for its rules page
  var RULES_DEPARTURE = 'forestRulesTable';
  var SOUND_KNOCK = 'knock';   // a sound's name, as config/sounds.json holds it (the others are said once, where played)
  var PARAM_SEATS = PARAM.seats;   // the address's word for the seats, which the setup's field is named by too

  // The names every part of the script shares: the document, its two queries, the main and the table (the script ends
  // here on a page that has none), the screens and a phone's width, the address, the lantern and Pause.
  var d = document, root = d.documentElement;
  var $ = function (s, el) { return (el || d).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); };
  var main = d.getElementById('main'), table = d.getElementById('table');
  if (!main || !table) return;
  var setup = d.getElementById('setup'), end = d.getElementById('end');
  var narrow = {get matches() { return root.dataset.screenClass === DATA.layout.screenBounds.phone.name; }};
  var address = REVIEW_QUERY;
  var lantern, pauseB;
  // the lantern is a second pause button; the two always agree. While paused the head's button is "Play on" (its glyph
  // and name follow data-cover in the stylesheet); the lantern keeps its name and says paused by aria-pressed.
  var lampB;
  function pausedIs(on) { if (lampB) lampB.setAttribute('aria-pressed', String(on)); }
