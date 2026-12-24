// The two things a card's caption can show: the card's area, or the service of a game whose rule is built on services.
export const AREA_CAPTION = "area";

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
export const STATE_RESULT = "result";

export const VERDICT_RIGHT = "right";
export const VERDICT_WRONG = "wrong";
export const VERDICT_LATE = "late";

export const COVER_PAUSED = "paused";
export const COVER_SLEPT = "slept";
export const ANSWERS_ALOUD = "aloud";
// the small stump's places, round the table from the bottom, as the seats' data-at names them
export const ring = ["bottom", "left", "top", "right"];
export const CREATURE_OWL = "owl";
export const CREATURE_HEDGEHOG = "hedgehog";
export const CREATURE_MUSHROOM = "mushroom";

export const ANSWERS_PICK = "pick";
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
export const ACTION_CLOCK = "clock";
export const ACTION_PICK = "pick";
export const ACTION_CONFIRM = "confirm";
export const ACTION_SHOW = "show";
export const ACTION_MARK = "mark";
export const ACTION_NEXT = "next";
export const ACTION_CHOOSE = "choose";
export const ACTION_REMOVE = "remove";
export const ACTION_PLAY = "play";
