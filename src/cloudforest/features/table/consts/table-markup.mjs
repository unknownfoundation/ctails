// These hooks are owned by the feature that reads them.
export const QUESTION_WINDOW_ID = "question-window";
export const PAUSE_CONTROL_ID = "pause";
export const LAMP_CONTROL_ID = "lamp";
export const ANNOUNCER_ID = "say";
export const COVER_ID = "cover";
export const LEAVE_DIALOG_ID = "leave";
export const COVER_HEADING_ID = "cover-heading";
export const LEAVE_OWL_ID = "leave-owl";
export const SUIT_HEADING_ID = "name-suit-heading";
export const DECK_BADGE_CLASS = "deck-left";
export const GAME_PANEL_PREFIX = "game-panel-";
export const CREATURE_CLASS_PREFIX = "creature-";
export const GLOW_CLASS = "glow";
export const HAND_SCROLL_ATTRIBUTE = "data-hand-scroll";
export const PAUSED_TOOL_ATTRIBUTE = "data-paused-tool";
export const PAUSED_RULES_VALUE = "rules";
export const PAUSED_END_VALUE = "end";
export const SHOW_ANSWER_CLASS = "show-ans";
export const CONFIRM_ANSWER_CLASS = "confirm";
export const BOARD_ACTION_ATTRIBUTE = "data-game-go";

export const QUESTION_WINDOW_SELECTOR = "#" + QUESTION_WINDOW_ID;
export const PAUSE_CONTROL = "#" + PAUSE_CONTROL_ID;
export const LAMP_CONTROL = "#" + LAMP_CONTROL_ID;
export const DECK_BADGE = "." + DECK_BADGE_CLASS;
export const SUIT_HEADING = "#" + SUIT_HEADING_ID;
export const GLOW = "." + GLOW_CLASS;
export const GAME_PANEL_SELECTOR_PREFIX = "." + GAME_PANEL_PREFIX;
export const CREATURE_SELECTOR_PREFIX = "." + CREATURE_CLASS_PREFIX;

export const CREATURE_SELECTOR = ".critter";

export const HEAP = ".heap";

export const TURN_LIGHT = ".turn-light";

export const PLACE_MARK = ".place-mark";

export const PLACE_WORD = ".place";

export const CARD_RANK = ".rank";

export const DECK_STACK = ".deck";

export const DECKS_LEFT = ".title .decks-left";

export const FRONT_STACK = ".deck .stack";

export const DRAW_CARD = "draw-card";

export const TABLE_CENTRE = ".centre";

export const PLAY_COVER = "#" + COVER_ID;

export const LEAVE_DIALOG = "#" + LEAVE_DIALOG_ID;

export const SUIT_WINDOW = ".name-suit";

export const PAUSE_ART = ".pause-art";

export const SHORT_OWL_LINE = ".owl-line";

export const TABLE_OWL_GROUP = ".table-owl";

export const RETIRED_HAND_CARDS = ".gone, .drawn";

export const HAND_TOGGLE = ".hand-toggle";

export const SCORE_LINE = ".score";

export const TOP_CARD = ".top-card";

export const SEAT_NAME = ".who b";

export const CARD_FIGURE = ".card-figure";

export const SEAT_ANIMAL_NAME = ".who .visually-hidden";

export const PAUSE_CONTROLS =
	PAUSE_CONTROL + "," + LAMP_CONTROL + ',[data-go="resume"]';

export const END_GAME = "over";

export const PAUSE_RULES =
	"[" + PAUSED_TOOL_ATTRIBUTE + '="' + PAUSED_RULES_VALUE + '"]';

export const PAUSE_END =
	"[" + PAUSED_TOOL_ATTRIBUTE + '="' + PAUSED_END_VALUE + '"]';

export const CARD = ".card";

export const CARD_SEAL = ".seal";

export const CARD_CAPTION = ".caption";

export const FLASH_PLACES = ".flash-board > li";

export const QUESTION_HEADING = "question-heading";

export const QUESTION_PANEL = ".question-panel";

export const QUESTION_BODY = ".question-body";

export const TABLE_TOOLS = ".tools";

export const LIVE_TABLE_PARTS =
	TABLE_TOOLS + ",dialog,.cover,.name-suit,.dealing-card";

export const QUESTION_CONTROLS = "button,a[href]";

export const CHOICE_ITEM = ".choice-item";

export const CLOCK_FIGURE = ".timer-figure .timer-chosen";

export const HAND = ".hand";

export const HAND_CARD_ITEM = ".hand > li";

export const LIFTED_CARDS =
	HAND_CARD_ITEM + ".picked, " + FLASH_PLACES + ".picked";

export const PICK = ".pick";

export const PLATE = ".plate";

export const PORTRAIT_IMAGE = ".portrait img";

export const SEAT = ".seat";

export const SEAT_IS_TURN = ".seat.is-turn";

// Cards stay dim and waiting-sized until the lights come up.
export const OPENING_DEAL = "data-opening-deal";

export const REAR_CLOUD = ".moss-back";

export const TABLE_TITLE = ".title";

export const SUITS_BUTTON = ".suits button";

export const PAGE_HEADING = "h1";

export const RULES_OPEN = "rules-open";

export const PILE = ".pile";

export const PILE_STACK = ".pile-stack";

export const TABLE_TIMER = ".timer";

export const OPEN_RULES_CONTROLS =
	"#" +
	RULES_OPEN +
	", [" +
	PAUSED_TOOL_ATTRIBUTE +
	"=" +
	PAUSED_RULES_VALUE +
	"]";

export const QUESTION_MAIN_ACTIONS =
	"." +
	SHOW_ANSWER_CLASS +
	", ." +
	CONFIRM_ANSWER_CLASS +
	", [" +
	BOARD_ACTION_ATTRIBUTE +
	'="next"]';
