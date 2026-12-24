// The shuffle and the pile expose different numbers of cards.
export const SHUFFLE_LAYER_COUNT = 7;
// Card releases add frames at these indices of the shuffle path.
export const shuffleFallsIndex = [3, 5];
// The pile shows at most this many card layers.
export const PILE_LAYER_COUNT = 8;

// The first card releases after the shuffle's fall begins.
export const SHUFFLE_FIRST_RELEASE_SHARE = 0.12;
// Stagger the remaining releases across part of the fall, leaving time to settle.
export const SHUFFLE_RELEASE_SPREAD_SHARE = 0.42;

// The hand holds its previous place through half the flight; a card bound for the pile lifts at that point.
export const FLIGHT_MIDPOINT_SHARE = 0.5;
// A card reaches the pile before the end so its last movement lowers it onto the stack.
export const PILE_LAND_SHARE = 0.85;

// Bring a dealing card into view early in the flight.
export const DEAL_VISIBLE_SHARE = 0.2;

// The card's turn cue follows the two notes of the answer cue.
export const CARD_TURN_CUE_NOTE_COUNT = 2;
