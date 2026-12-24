import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { readFileSync } from "node:fs";
import { findCheckpointKey } from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";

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

const LEGACY_WARNING = 30;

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
const TABLE_STATE_ADDRESSES = ["?state=played", "?state=paused"];

const SUITS = 4;

const SWIPE = { start: 240, end: 60 };

const CREATURE_ANIMATION_MS = 600;

const CREATURE_REPEAT_PRESS_MS = 360;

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
	WIDER_SCREEN_PATTERN,
	CARD_EFFECT_LOST_PATTERN,
	YOUR_ANSWER_PATTERN,
	TIME_UP_NO_ANSWER_PATTERN,
	PAUSED_PATTERN,
	THIS_CARD_MOVES_YOU_PATTERN,
	RUNG_PATTERN,
	DREW_CARD_FIND_PLAY_PATTERN,
	REACH_TOP_WIN_PATTERN,
	EACH_SEAT_STARTS_BASE_PATTERN,
	CHOOSE_RUNGS_PATTERN,
	RIGHT_MOVES_YOU_UP_PATTERN,
	EMPTY_HAND_DRAW_CARD_PATTERN,
	NUMBER_CARD_MOVES_YOU_PATTERN,
	STILL_MOVES_YOU_RUNG_PATTERN,
	COURT_CARD_MOVES_YOU_PATTERN,
	ACE_MOVES_YOU_RUNGS_PATTERN,
	RANK_PATTERN,
	CONE_LEAF_ACORN_MUSHROOM_PATTERN,
	CONE_LEAF_ACORN_MUSHROOM_EXPRESSION,
	WHAT_HOW_WORKS_WHEN_PATTERN,
	SAY_YOUR_ANSWER_ALOUD_PATTERN,
	CORRECT_ANSWER_PATTERN,
	CHANGE_UNTIL_YOU_CONFIRM_PATTERN,
	YOUR_ANSWER_EXPRESSION,
	GAME_TILE_COUNT,
	SETTINGS_KEY,
	HEADING,
	DESKTOP_VIEWPORT,
	PHONE_VIEWPORT,
	VERDICT_TIME,
	LEGACY_WARNING,
	FOLD_TIME,
	TURN_STAGES,
	DRAW_FLIGHT,
	FLIGHT_SHADOW,
	PEEK_WAIT,
	PEEK_OPEN,
	PEEK_HOLD,
	TREE_GROWTH,
	WINNER_SAMPLES,
	WINNER_MOMENT,
	OWL_PLATE_WIDTH,
	OWL_BOARD_WORDS,
	NARROW_PHONE_VIEWPORT,
	TABLE_STEP,
	GAME_STEP,
	TABLE_STATE_ADDRESSES,
	SUITS,
	SWIPE,
	CREATURE_ANIMATION_MS,
	CREATURE_REPEAT_PRESS_MS,
	FLIGHT_CLOCK_TOLERANCE_MS,
	COMPACT_CARD_TARGET,
	CARD_TARGET,
	VERDICT_SOURCE_TARGET,
	PHONE_HAND_STEP,
	KING_PHONE_STEPS,
	PHONE_RAIL_WIDTH,
	COLLECT_HAND,
	COLLECT_OPENING_HAND,
	LADDER_TURN_ALLOWANCE,
	COLLECT_PHONE_CARD,
	COLLECT_PHONE_LANE,
	CORNER_INSET,
	WHOLE_PIXEL,
	CEREMONY_DURATION,
	FOUR_SEATS,
	MULTIPLAYER_SEATS,
	TABLE_CONTROLS,
	LADDER_HAND,
	LADDER_HEIGHTS,
	LADDER_REFILL_DEALS,
	LADDER_DEFAULT_HEIGHT,
	FLASH_PLATE_DEAL_SEEDS,
	CROWDED_HAND_SIZE,
	KING_RECEIVER_HAND_SIZES,
	LAST_CARD_PLATE_SEEDS,
	LADDER_PLATE_SEEDS,
	WRAPPING_FLASH_SEAT_NAME,
	LADDER_CAPTION_SAMPLE_SHARES,
	FLASH_BOARD_BY_SEATS,
	FLASH_SEAT_COUNTS,
	FLASH_RELOAD_SEED,
	FLASH_GAME_KEY,
	SHORTEST_LADDER_HEIGHT,
	BOARD_CASE_SEATS,
	TABLE_VIEWPORTS,
	REMAINING,
	REMOVED_INSTRUCTIONS,
};
