// The ids of the page's contract that the templates write into the markup: the states of a game and of a question, the
// verdicts, and a card's place in a hand. The logic's data must keep these ids; the page's script names the same ids in
// its first part.
export const STATE_QUESTION = 'question';
export const STATE_RESULT = 'result';

export const VERDICT_RIGHT = 'right';
export const VERDICT_WRONG = 'wrong';
export const VERDICT_LATE = 'late';

export const HAND_DRAWN = 'drawn';
