// Award places keep their beat and podium order independent of the report markup.
export const THREE_WINNERS = 3;
export const FOUR_WINNERS = 4;
const TWO_PLACES_AWARDS = [0, 14, 32, 44];
const THREE_PLACES_AWARDS = [0, 10, 20, 36, 46];
const FOUR_PLACES_AWARDS = [0, 9, 19, 28, 42, 50];
export const AWARD_TIMINGS = [
	null,
	null,
	TWO_PLACES_AWARDS,
	THREE_PLACES_AWARDS,
	FOUR_PLACES_AWARDS,
];
export const SHARED_SECOND_AWARDS = [0, 9, 19, 36, 48];
export const SOLO_AWARDS_WAVE = 8;
export const AWARD_SLOTS = [3, 2, 4, 1];
