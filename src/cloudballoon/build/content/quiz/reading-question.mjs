// The first reading card supplies the reusable live shell and its progress labels.
import { QUESTION_SCORE_WORD } from "../../../consts/quiz-vocabulary.mjs";
import {
	buildQuestionSource,
	selectCorrectChoices,
} from "../../../features/quiz/quiz.mjs";

export const buildReadingQuestion = (question, index, total) => {
	const position = index + 1;
	const counter = { n: position, m: total },
		score = { n: 0 };
	const progressFill = {
		counter: { label: "question.counter", fill: counter },
		mark: { label: "question.mark" },
		score: { label: QUESTION_SCORE_WORD, fill: score },
	};
	const field = question.field;
	const correctChoices = selectCorrectChoices(question).map((choice) => ({
		field: buildQuestionSource(
			question,
			`choices[${question.choices.indexOf(choice)}].text`,
		),
		text: choice.text,
	}));
	return {
		position,
		counter,
		score,
		progressFill,
		field,
		correctChoices,
		isFirst: index === 0,
	};
};
