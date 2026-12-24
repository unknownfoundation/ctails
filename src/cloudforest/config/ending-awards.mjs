// Award places keep their beat and podium order independent of the report markup.
export const THREE_AWARD_PLACES_COUNT = 3;
// A fourth place identifies the trailing group after a shared second.
export const FOURTH_AWARD_PLACE_INDEX = 4;
// For two places, these beats start each place and the group wave, then finish the ceremony.
const twoPlacesAwardsTenths = [0, 14, 32, 44];
// For three places, these beats start each place and the group wave, then finish the ceremony.
const threePlacesAwardsTenths = [0, 10, 20, 36, 46];
// For four places, these beats start each place and the group wave, then finish the ceremony.
const fourPlacesAwardsTenths = [0, 9, 19, 28, 42, 50];
// The number of places indexes the corresponding ceremony timings.
export const awardTimingsTenths = [
	null,
	null,
	twoPlacesAwardsTenths,
	threePlacesAwardsTenths,
	fourPlacesAwardsTenths,
];
// Two second-place seats share a beat; the following place and wave have their own beats.
export const sharedSecondAwardsTenths = [0, 9, 19, 36, 48];
// A solo figure waves for this many tenths before its ceremony finishes.
export const SOLO_AWARDS_WAVE_TENTHS = 8;
// The first place occupies the third column; other places alternate to its left and right.
export const awardSlotsIndex = [3, 2, 4, 1];
