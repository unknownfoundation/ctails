// The two things a card's caption can show: the card's area, or the service of a game whose rule is built on services.
export const AREA_CAPTION = 'area';

// The ids of the games that the templates write into the markup and the address. The logic's data must keep these ids.
export const GAME_FLASH = 'flash';
export const GAME_LADDER = 'ladder';

// The ids of the page's contract that the templates write into the markup: the states of a game and of a question, the
// verdicts, and a card's place in a hand. The logic's data must keep these ids.
export const STATE_QUESTION = 'question';
export const STATE_RESULT = 'result';

export const VERDICT_RIGHT = 'right';
export const VERDICT_WRONG = 'wrong';
export const VERDICT_LATE = 'late';

export const HAND_DRAWN = 'drawn';

const _STATE_ROUND = 'round';
export const STATE_RIGHT = VERDICT_RIGHT;
export const STATE_WRONG = VERDICT_WRONG;
export const STATE_LATE = VERDICT_LATE;
export const COVER_PAUSED = 'paused';
export const COVER_SLEPT = 'slept';
export const ANSWERS_ALOUD = 'aloud';
// the small stump's places, round the table from the bottom, as the seats' data-at names them
export const RING = ['bottom', 'left', 'top', 'right'];
const _AT_BOTTOM = RING[0], _AT_TOP = RING[2];
export const CREATURE_OWL = 'owl';
export const CREATURE_HEDGEHOG = 'hedgehog';
export const CREATURE_MUSHROOM = 'mushroom';
