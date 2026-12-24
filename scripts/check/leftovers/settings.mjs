// A phrase must be long enough to distinguish a source value from ordinary words.
export const LEFTOVER_MINIMUM_LENGTH = 5;

export const LEFTOVER_DIAGNOSTIC_LENGTH = 60;

export const QUOTED_MARKUP_TEXT = new RegExp(
	String.raw`(['"])((?:\\.|(?!\1).){${LEFTOVER_MINIMUM_LENGTH},})\1`,
	"g",
);

export const SHOWN_MARKUP_TEXT = new RegExp(
	`>([^<>{}]{${LEFTOVER_MINIMUM_LENGTH},})<`,
	"g",
);
