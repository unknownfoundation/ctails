import { readFileSync } from "node:fs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { findCheckpointKey } from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";

const WIDER_SCREEN_PATTERN = /A wider screen/;

const CARD_EFFECT_LOST_PATTERN = /The card’s effect is lost/;

const YOUR_ANSWER_PATTERN = /Your answer/;

const TIME_UP_NO_ANSWER_PATTERN = /Time is up: no answer/;

const PAUSED_PATTERN = /Paused/;

const THIS_CARD_MOVES_YOU_PATTERN =
	/This card moves you [123] rungs?\. Rung 0\./;

const RUNG_PATTERN = /Rung 0 of 10/;

const DREW_CARD_FIND_PLAY_PATTERN = /drew 1 card to find a play/;

const REACH_TOP_WIN_PATTERN = /Reach the top to win/;

const EACH_SEAT_STARTS_BASE_PATTERN =
	/Each seat starts at the base with 6 cards/;

const CHOOSE_RUNGS_PATTERN = /Choose 5, 10 or 15 rungs/;

const RIGHT_MOVES_YOU_UP_PATTERN =
	/right moves you up its rungs, wrong or late moves you down, never below the base/;

const EMPTY_HAND_DRAW_CARD_PATTERN = /With an empty hand, draw a card/;

const NUMBER_CARD_MOVES_YOU_PATTERN =
	/A number card moves you 1 rung and asks a simple question/;

const STILL_MOVES_YOU_RUNG_PATTERN = /It still moves you 1 rung/;

const COURT_CARD_MOVES_YOU_PATTERN =
	/A court card moves you 2 rungs and asks a middle question/;

const ACE_MOVES_YOU_RUNGS_PATTERN =
	/An ace moves you 3 rungs and asks a hard question/;

const RANK_PATTERN = /^(?:[2-9]|10|J|Q|K|A)$/;

const CONE_LEAF_ACORN_MUSHROOM_PATTERN = /^(cone|leaf|acorn|mushroom)$/;

const CONE_LEAF_ACORN_MUSHROOM_EXPRESSION = /^(Cone|Leaf|Acorn|Mushroom)$/;

const WHAT_HOW_WORKS_WHEN_PATTERN =
	/What it is|How it works|When to take it|Which to pick/;

const SAY_YOUR_ANSWER_ALOUD_PATTERN = /Say your answer aloud/;

const CORRECT_ANSWER_PATTERN = /Correct answer:/;

const CHANGE_UNTIL_YOU_CONFIRM_PATTERN = /Change until you confirm/;

const YOUR_ANSWER_EXPRESSION = /Your answer:/;

const GAME_TILE_COUNT = 4;

const SETTINGS_KEY = "cloudforest.settings";

const HEADING = "#question-heading";

const DESKTOP_VIEWPORT = { width: 1440, height: 900, mobile: false };

const PHONE_VIEWPORT = { width: 360, height: 740, mobile: true };

const VERDICT_TIME = 320;

const FOLD_TIME = 200;

const TURN_STAGES = [900, 520, 320, 200, 900];

const DRAW_FLIGHT = [900, 0];

const FLIGHT_SHADOW = "rgba(0, 0, 0, 0.2) 16px 16px 0px 0px";

const PEEK_WAIT = { min: 20000, max: 40000 };

const PEEK_OPEN = 120;

const PEEK_HOLD = 1600;

const TREE_GROWTH = { groups: 3, duration: 1400, step: 80 };

const WINNER_SAMPLES = [
	[0, 0, 1],
	[270, -10, 1.08],
	[500, 0, 1],
	[680, -5, 1],
	[900, 0, 1],
];

const WINNER_MOMENT = 900;

const OWL_PLATE_WIDTH = 264;

const OWL_BOARD_WORDS = readSourceRecord(
	readFileSync(resolveSourceUrl("src/cloudforest/locales/owl.mjs"), "utf8"),
).table;

const NARROW_PHONE_VIEWPORT = { ...PHONE_VIEWPORT, width: 320 };

const TABLE_STEP = 2;

const GAME_STEP = 3;

// the question window and the pause lie on the table, with the table's three buttons live above them; every other window is a native modal
const TABLE_STATE_ADDRESSES = [
	"?screen=table&game=last-card&state=question",
	"?screen=table&game=last-card&state=question&pause=pressed",
];

const SUITS = 4;

const SWIPE = { start: 240, end: 60 };

const CRITTER_ANIMATION_MS = 600;

const CRITTER_REPEAT_PRESS_MS = 360;

const FLIGHT_CLOCK_TOLERANCE_MS = 250;

const COMPACT_CARD_TARGET = 24;

const CARD_TARGET = 44;

const VERDICT_SOURCE_TARGET = 44;

const PHONE_HAND_STEP = 40;

const KING_PHONE_CARDS = 7,
	KING_PHONE_STEPS = Array(KING_PHONE_CARDS).fill(PHONE_HAND_STEP);

const PHONE_RAIL_WIDTH = 336;

const COLLECT_HAND = 7;

const COLLECT_OPENING_HAND = 6;

const LADDER_TURN_ALLOWANCE = 3;

const COLLECT_PHONE_CARD = 96;

const COLLECT_PHONE_LANE = 336;

const CORNER_INSET = 6;

// the browser scrolls and reports sizes in whole pixels, so a box scrolled to the edge or one line high can read one pixel off
const WHOLE_PIXEL = 1;

const CEREMONY_DURATION = 5000;

const FOUR_SEATS = 4;

const MULTIPLAYER_SEATS = [2, 3, 4];

const TABLE_CONTROLS = 3;

const LADDER_HAND = 6;

const LADDER_HEIGHTS = [5, 10, 15];

const LADDER_REFILL_DEALS = [
	[1, 36102],
	[2, 36202],
];

const LADDER_DEFAULT_HEIGHT = 10;

const LADDER_WRAPPING_PROMPT_SEED = 3218976787;

const FLASH_PLATE_DEAL_SEEDS = Object.freeze({ 3: 51164642, 4: 1372040735 });

const LAST_CARD_PLATE_DEAL_SEED = 3783829580;

const LADDER_THREE_SEAT_PLATE_DEAL_SEED = 4214413870;

const CROWDED_HAND_SIZE = 12;

const KING_RECEIVER_HAND_SIZES = [10, 11, CROWDED_HAND_SIZE];

const LAST_CARD_FULL_HAND_SEED = 3677075927;

const LAST_CARD_PLATE_SEEDS = {
	2: LAST_CARD_FULL_HAND_SEED,
	4: LAST_CARD_PLATE_DEAL_SEED,
};

const LADDER_PLATE_SEEDS = {
	3: LADDER_THREE_SEAT_PLATE_DEAL_SEED,
	4: LADDER_WRAPPING_PROMPT_SEED,
};

const WRAPPING_FLASH_SEAT_NAME = "Emoji-Only Reviewer";

const LADDER_CAPTION_SAMPLE_SHARES = Object.freeze([0.1, 0.5, 0.9]);

const FLASH_BOARD_BY_SEATS = [20, 20, 30, 20];

const FLASH_SEAT_COUNTS = [1, 2, 3, 4];

const FLASH_RELOAD_SEED = 42;

const FLASH_GAME_KEY = findCheckpointKey("flash");

const SHORTEST_LADDER_HEIGHT = 5;

const BOARD_CASE_SEATS = [2, 4];

const TABLE_VIEWPORTS = [PHONE_VIEWPORT, DESKTOP_VIEWPORT];

const REMAINING =
	/\b\d[\d,]*\s+(?:questions?|cards?|games?)\s+(?:left|remaining)\b/i;

const REMOVED_INSTRUCTIONS =
	/Pick one, then confirm\.|Back again|See the ladders|One card for all\.|Each writes a letter|This round/;

export {
	ACE_MOVES_YOU_RUNGS_PATTERN,
	BOARD_CASE_SEATS,
	CARD_EFFECT_LOST_PATTERN,
	CARD_TARGET,
	CEREMONY_DURATION,
	CHANGE_UNTIL_YOU_CONFIRM_PATTERN,
	CHOOSE_RUNGS_PATTERN,
	COLLECT_HAND,
	COLLECT_OPENING_HAND,
	COLLECT_PHONE_CARD,
	COLLECT_PHONE_LANE,
	COMPACT_CARD_TARGET,
	CONE_LEAF_ACORN_MUSHROOM_EXPRESSION,
	CONE_LEAF_ACORN_MUSHROOM_PATTERN,
	CORNER_INSET,
	CORRECT_ANSWER_PATTERN,
	COURT_CARD_MOVES_YOU_PATTERN,
	CRITTER_ANIMATION_MS,
	CRITTER_REPEAT_PRESS_MS,
	CROWDED_HAND_SIZE,
	DESKTOP_VIEWPORT,
	DRAW_FLIGHT,
	DREW_CARD_FIND_PLAY_PATTERN,
	EACH_SEAT_STARTS_BASE_PATTERN,
	EMPTY_HAND_DRAW_CARD_PATTERN,
	FLASH_BOARD_BY_SEATS,
	FLASH_GAME_KEY,
	FLASH_PLATE_DEAL_SEEDS,
	FLASH_RELOAD_SEED,
	FLASH_SEAT_COUNTS,
	FLIGHT_CLOCK_TOLERANCE_MS,
	FLIGHT_SHADOW,
	FOLD_TIME,
	FOUR_SEATS,
	GAME_STEP,
	GAME_TILE_COUNT,
	HEADING,
	KING_PHONE_STEPS,
	KING_RECEIVER_HAND_SIZES,
	LADDER_CAPTION_SAMPLE_SHARES,
	LADDER_DEFAULT_HEIGHT,
	LADDER_HAND,
	LADDER_HEIGHTS,
	LADDER_PLATE_SEEDS,
	LADDER_REFILL_DEALS,
	LADDER_TURN_ALLOWANCE,
	LAST_CARD_PLATE_SEEDS,
	MULTIPLAYER_SEATS,
	NARROW_PHONE_VIEWPORT,
	NUMBER_CARD_MOVES_YOU_PATTERN,
	OWL_BOARD_WORDS,
	OWL_PLATE_WIDTH,
	PAUSED_PATTERN,
	PEEK_HOLD,
	PEEK_OPEN,
	PEEK_WAIT,
	PHONE_HAND_STEP,
	PHONE_RAIL_WIDTH,
	PHONE_VIEWPORT,
	RANK_PATTERN,
	REACH_TOP_WIN_PATTERN,
	REMAINING,
	REMOVED_INSTRUCTIONS,
	RIGHT_MOVES_YOU_UP_PATTERN,
	RUNG_PATTERN,
	SAY_YOUR_ANSWER_ALOUD_PATTERN,
	SETTINGS_KEY,
	SHORTEST_LADDER_HEIGHT,
	STILL_MOVES_YOU_RUNG_PATTERN,
	SUITS,
	SWIPE,
	TABLE_CONTROLS,
	TABLE_STATE_ADDRESSES,
	TABLE_STEP,
	TABLE_VIEWPORTS,
	THIS_CARD_MOVES_YOU_PATTERN,
	TIME_UP_NO_ANSWER_PATTERN,
	TREE_GROWTH,
	TURN_STAGES,
	VERDICT_SOURCE_TARGET,
	VERDICT_TIME,
	WHAT_HOW_WORKS_WHEN_PATTERN,
	WHOLE_PIXEL,
	WIDER_SCREEN_PATTERN,
	WINNER_MOMENT,
	WINNER_SAMPLES,
	WRAPPING_FLASH_SEAT_NAME,
	YOUR_ANSWER_EXPRESSION,
	YOUR_ANSWER_PATTERN,
};
