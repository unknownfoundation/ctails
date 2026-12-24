// The live question and the flag show the same count of right answers.
import { LIVE_QUESTION_SCORE_WORD } from "../consts/quiz-vocabulary.mjs";

export const writeLiveScore = (target, right, writeWord) =>
	writeWord(target, LIVE_QUESTION_SCORE_WORD, { n: right });
