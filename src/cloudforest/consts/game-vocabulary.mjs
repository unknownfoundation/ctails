// The ids of the games that the templates write into the markup and the address. The logic's data must keep these ids.

export const GAME = Object.freeze({
	lastCard: "last-card",
	collect: "collect",
	ladder: "ladder",
	flash: "flash",
});

// The page, question and verdict identifiers agree across rendered markup and play state.
export const PAGE_SCREEN = Object.freeze({
	setup: "setup",
	play: "play",
	end: "end",
});

export const STATE_QUESTION = "question";

export const VERDICT_RIGHT = "right";

export const VERDICT_WRONG = "wrong";

export const VERDICT_LATE = "late";

export const COVER_PAUSED = "paused";

export const COVER_BACK = "back";

export const COVER_SLEPT = "slept";

export const ANSWER_MODE_ALOUD = "aloud";

export const CRITTER_OWL = "owl";

export const CRITTER_HEDGEHOG = "hedgehog";

export const CRITTER_MUSHROOM = "mushroom";

export const ANSWER_MODE_PICK = "pick";

export const COVER_REASON_PAUSE = "pause";

export const COVER_REASON_AWAY = "away";

export const COVER_REASON_SLEEP = "sleep";

export const PHASE_CHOOSE = "choose";

export const PHASE_READY = "ready";

export const PHASE_SHOWN = "shown";

export const PHASE_JUDGED = "judged";

export const PHASE_OWING = "owing";

export const PHASE_REMOVE = "remove";

export const PHASE_SUIT = "suit";

export const EVENT_DECK_EMPTIED = "deckEmptied";

export const END_DECKS_SPENT = "decks-spent";

export const ACTION_PAUSE = "pause";

export const ACTION_HIDE = "hide";

export const ACTION_SLEEP = "sleep";

export const ACTION_VISIBLE = "visible";

export const ACTION_WAKE = "wake";

export const ACTION_RESUME = "resume";

export const COVER_ACTIONS = Object.freeze([
	ACTION_PAUSE,
	ACTION_HIDE,
	ACTION_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ACTION_RESUME,
]);

export const ACTION_CLOCK = "clock";

export const ACTION_PICK = "pick";

export const ACTION_CONFIRM = "confirm";

export const ACTION_SHOW = "show";

export const ACTION_MARK = "mark";

export const ACTION_NEXT = "next";

export const ACTION_CHOOSE = "choose";

export const ACTION_REMOVE = "remove";

export const ACTION_PLAY = "play";

export const ACTION_ABANDON = "abandon";

export const ACTION_DRAW = "draw";

export const ACTION_NAME_SUIT = "nameSuit";

export const ACTION_VERDICT = "verdict";

export const EVENT_VERDICT = "verdict";

export const END_LIST_MET = "list-met";

export const END_TOP = "top";

export const END_EMPTY_HAND = "empty-hand";

export const END_BOARD_EMPTY = "board-empty";

export const BOTTOM_SEAT_PLACE = "bottom";

export const EVENT_STARTED = "started";

export const EVENT_SIGNAL = "signal";

export const EVENT_TICK = "tick";

export const EVENT_LATE = "late";

export const EVENT_RESUMED = "resumed";

export const EVENT_RESUME_REQUIRED = "resumeRequired";

export const EVENT_COVERED = "covered";

export const EVENT_ABANDONED = "abandoned";

export const EVENT_PICKS_CHANGED = "picksChanged";

export const EVENT_PLAYED = "played";

export const EVENT_TURN_OPENED = "turnOpened";

export const EVENT_ROUND_FINISHING = "roundFinishing";

export const EVENT_DREW = "drew";

export const EVENT_CARD_DEALT = "cardDealt";

export const EVENT_DEALT = "dealt";

export const EVENT_REBUILT = "rebuilt";

export const EVENT_BOARD_LAID = "boardLaid";

export const EVENT_SHED = "shed";

export const EVENT_DISCARDED = "discarded";

export const EVENT_SUIT_NAMED = "suitNamed";

export const EVENT_ANSWER_SHOWN = "answerShown";

export const EVENT_ENDED = "ended";

export const EVENT_QUESTION_OPENED = "questionOpened";

export const EVENT_NEWER_TABLE_FOUND = "newerTableFound";

export const LEFT_SEAT_PLACE = "left";

export const RIGHT_SEAT_PLACE = "right";

export const TOP_SEAT_PLACE = "top";

export const FOOT_SEAT_PLACE = "foot";

// Cue names shared by the receivers of the same sound.
export const SOUND_KNOCK = "knock";

export const SOUND_CRITTER = "critter";

export const SOUND_PICK = "pick";

export const SOUND_SHEET = "sheet";

export const SOUND_CHOOSE = "choose";

export const SOUND_WIN = "win";

export const SOUND_DEAL = "deal";

export const SOUND_COUNT = "count";

export const SOUND_RIFFLE = "riffle";

export const SOUND_FLIP = "flip";

// Arrangement and effects are read by more than one feature.
export const ARRANGEMENT_STACKED = "stacked";

export const ARRANGEMENT_UNFITTED = "unfitted";

export const ARRANGEMENT_PLACED = "placed";

export const EFFECT_PENALTY = "penalty";

export const EFFECT_PLAY_AGAIN = "playAgain";

// Stored zone names are shared by all position readers.
export const ZONE_DECK = "deck";

export const ZONE_PILE = "pile";

export const ZONE_STOCK = "stock";

export const ZONE_LAID = "laid";
