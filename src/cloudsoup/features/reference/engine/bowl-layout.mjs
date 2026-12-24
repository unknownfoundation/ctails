// The drawing uses the bowl SVG's coordinate system. A multi-letter name leaves its last letter outside the bowl.
const BOWL_CENTER = 452;

const BOWL_PAIR_START = 410;

const BOWL_PAIR_SPAN = 90;

const BOWL_START = 392;

const BOWL_SPAN = 120;

const BOWL_Y = 352;

const BOWL_Y_STEP = 6;

const BOWL_SECOND_TILT = "rotate(9 520 336)";

const BOWL_ESCAPED_AT = "translate(262 384) rotate(-74)";

// the letters of a service's name, where its name unfolds from them
const listExpansionLetters = (card) =>
	card.unfold?.words.flatMap(({ letter }, index) =>
		letter === null ? [] : [{ letter, index }],
	) ?? [];

export const buildBowlLetters = (card) => {
	const letters = listExpansionLetters(card);
	const inBowl = letters.length > 1 ? letters.slice(0, -1) : letters;
	const escaped = letters.length > 1 ? letters[letters.length - 1] : null;
	const resolveLetterX = (i) => {
		if (inBowl.length === 1) {
			return BOWL_CENTER;
		}
		if (inBowl.length === 2) {
			return BOWL_PAIR_START + i * BOWL_PAIR_SPAN;
		}
		return BOWL_START + (i * BOWL_SPAN) / (inBowl.length - 1);
	};
	const placed = inBowl.map((character, i) => ({
		...character,
		x: resolveLetterX(i),
		y: BOWL_Y + (i % 2) * BOWL_Y_STEP,
		transform: i === 1 ? BOWL_SECOND_TILT : null,
	}));
	return {
		placed,
		escapedLetter: escaped && { ...escaped, transform: BOWL_ESCAPED_AT },
	};
};
