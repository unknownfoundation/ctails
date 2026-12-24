// The live question and the flag show the same count of right answers.
import { QUESTION_SCORE_WORD } from "../consts/quiz-vocabulary.mjs";

export const writeLiveScore = (target, right, writeWord) =>
	writeWord(target, QUESTION_SCORE_WORD, { n: right });
