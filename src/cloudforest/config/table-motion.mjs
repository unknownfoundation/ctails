// Seven cards are enough to read as a deck being riffled, while few layers are animated.
export const SHUFFLE_LAYER_COUNT = 7;

// Up to eight cards show the pile's fallen fan before it reads as one heap.
export const PILE_LAYER_COUNT = 8;

// Three offset backs give the stock its thickness.
export const DECK_BACK_COUNT = 3;

// Shuffle beats interpolate between the pile and stock, with the half-turn exposing each card face.
export const SHUFFLE_PILE_SHARE = 1;

export const SHUFFLE_DECK_SHARE = 0;

export const SHUFFLE_SPLIT_SHARE = 1;

export const SHUFFLE_STACK_SHARE = 0;

// The first card lets go 12% of the way into the fall, so the riffle is seen to start before cards drop.
export const SHUFFLE_FIRST_RELEASE_SHARE = 0.12;

// Stagger the remaining releases across part of the fall, leaving time to settle.
export const SHUFFLE_RELEASE_SPREAD_SHARE = 0.42;

// The hand holds its previous place through half the flight; a card bound for the pile lifts at that point.
export const FLIGHT_MIDPOINT_SHARE = 0.5;

// A card reaches the pile before the end so its last movement lowers it onto the stack.
export const PILE_LAND_SHARE = 0.85;

// A dealt card is fully visible by a fifth of its flight, so it is seen leaving the deck.
export const DEAL_VISIBLE_SHARE = 0.2;

// A dealt card leaves at 0.6 size and opens to full size in the hand, as if lifted from the deck.
export const DEAL_FLIGHT_SCALE = "scale(.6)";

// A slight shrink makes the question read as receding toward the pile as it closes.
export const QUESTION_FOLD_SCALE = "scale(.9)";

// The card's turn cue follows the two notes of the answer cue.
export const CARD_TURN_CUE_NOTE_COUNT = 2;
