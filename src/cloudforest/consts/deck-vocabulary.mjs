// Deck identifiers, printed effects and the service-icon size shared by cards and rules.
export const JOKER_KIND_ID = "joker";

export const NUMBER_KIND = "number";

export const ACE_KIND = "ace";

export const COURT_BAND = "court";

export const DIFFICULTY_SIMPLE = "simple";

export const DIFFICULTY_MIDDLE = "middle";

export const DIFFICULTY_HARD = "hard";

export const BANDS = Object.freeze(["low", "middle", COURT_BAND, ACE_KIND]);

export const JACK_KIND = "jack";

export const QUEEN_KIND = "queen";

export const KING_KIND = "king";

export const LAST_CARD_EFFECT_COUNT_FIELDS = Object.freeze({
	[JACK_KIND]: "jackSkipCount",
	[QUEEN_KIND]: "queenExtraCount",
	[KING_KIND]: "kingDrawCount",
});

// A service icon is the same size on a rules example and a card.
export const SERVICE_ICON_SIZE = 24;
