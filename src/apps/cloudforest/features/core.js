// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
  // The ids of the page's contract, named once: the states and verdicts, the covers, the games, the ways a table is
  // played, the places round the table, and the creatures. The page's markup and address carry them.
  // the hooks more than one part of the script queries: the script is one bundle, and its core holds what the parts share
  var CRITTER = '.critter';
  var HEAP = '.heap';
  var TURN_LIGHT = '.turn-light';
  var PLACE_MEDAL = '.pl';
  var PLACE_WORD = '.place';
  var CARD_RANK = '.rk';
  var DECK_STACK = '.deck';
  const DECKS_LEFT = '.title .decks-left';
  const FRONT_STACK = '.deck .stack';
  const DRAW_CARD = 'draw-card';
  const TABLE_CENTRE = '.centre';
  const PLAY_COVER = '#cover';
  const LEAVE_DIALOG = '#leave';
  const SUIT_WINDOW = '.name-suit';
  const PAUSE_ART = '.pause-art';
  const SHORT_OWL_LINE = '.owl-line';
  const TABLE_OWL_GROUP = '.table-owl';
  const RETIRED_HAND_CARDS = '.gone, .drawn';
  const HAND_TOGGLE = '.hand-toggle';
  var SCORE_LINE = '.score';
  var TOP_CARD = '.top-card';
  var SEAT_NAME = '.who b';
  const LENGTH_FIELD = '.len';
  const DECKS_FIELD = '.decks-choice';
  var END_AGAIN = 'end-again';
  const END_OTHER = 'end-other';
  var END_HEADING = 'end-h';
  var C_FIG = '.c-fig';
  var SEAT_ANIMAL_NAME = '.who .vh';
  var PAUSE_CONTROLS = '#pause,#lamp,[data-go="resume"]';
  const END_GAME = 'over';
  const PAUSE_RULES = '[data-paused-tool="rules"]';
  const PAUSE_END = '[data-paused-tool="end"]';
  var CARD = '.card';
  // marks a table left for its rules page
  var RULES_DEPARTURE = 'forestRulesTable';
  const CARD_SEAL = '.sp';
  const CARD_CAPTION = '.caption';
  const FLASH_PLACES = '.flash-board > li';
  const SET_CHOICE = '.set-choice';
  const QUESTION_HEADING = 'question-heading';
  const QUESTION_PANEL = '.question-panel';
  const QUESTION_BODY = '.question-body';
  const TABLE_TOOLS = '.tools';
  const LIVE_TABLE_PARTS = TABLE_TOOLS + ',dialog,.cover,.name-suit,.dealing-card';
  const QUESTION_CONTROLS = 'button,a[href]';
  var CHOICE_ITEM = '.choice-item';
  var CLOCK_FIGURE = '.t-fig .s0';
  var DRAW_ANIMAL_IMG = '.draw-animal img';
  const PORTRAIT_OPTION = '.portrait-option';
  var HAND = '.hand';
  var HAND_LI = '.hand > li';
  const LIFTED_CARDS = HAND_LI+'.picked, '+FLASH_PLACES+'.picked';
  var NAME_IN = '.name-in';
  var PICK = '.pick';
  const SET_NEXT='.set-next';
  const RESUME_CONTROL='[data-go="resume"]';
  var PLATE = '.plate';
  var PORTRAIT_IMG = '.portrait img';
  var SEAT = '.seat';
  var SEAT_IS_TURN = '.seat.is-turn';
  // cards stay dim and waiting-sized until the lights come up
  var OPENING_DEAL = 'data-opening-deal';
  var REAR_CLOUD = '.m-back';
  var TABLE_TITLE = '.title';
  var SUITS_BUTTON = '.suits button';
  var DATA_LABEL = '[data-label]';
  var PAGE_HEADING = 'h1';
  var RULES_OPEN = 'rules-open';
  var PLAYER_ROWS = '.players li';
  var START = 'start';
  var SOUND_KNOCK = 'knock';   // a sound's name, as config/sounds.json holds it (the others are said once, where played)
  const STATE_QUESTION = 'question';
  const PILE='.pile';
  const PILE_STACK='.pile-stack';
  const TABLE_TIMER='.timer';
  const CAPTION_SWITCH = 'input[name="captions"][value="on"]';
  const CAPTION_OFF = 'input[name="captions"][value="off"]';
  const FIELD_MARK = '[data-field]';
  var STATE_ROUND = 'round';
  var STATE_RIGHT = 'right';
  var STATE_WRONG = 'wrong';
  var STATE_LATE = 'late';
  var COVER_PAUSED = 'paused';
  var COVER_SLEPT = 'slept';
  var PARAM_SEATS = PARAM.seats;   // the address's word for the seats, which the setup's field is named by too
  var ANSWERS_ALOUD = 'aloud';
  // the small stump's places, round the table from the bottom, as the seats' data-at names them
  var RING = ['bottom', 'left', 'top', 'right'];
  var AT_BOTTOM = RING[0], AT_TOP = RING[2];
  var CREATURE_OWL = 'owl';
  var CREATURE_HEDGEHOG = 'hedgehog';
  var CREATURE_MUSHROOM = 'mushroom';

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
