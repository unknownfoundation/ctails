// The first reading card supplies the reusable live shell and its progress labels.
import { selectCorrectChoices } from "../engine/answer-choices.mjs";

export function prepareReadingQuestion(question, index, total) {
	const position = index + 1;
	const counter = { n: position, m: total },
		score = { count: 0 };
	const progressFill = {
		counter: { label: "question.counter", fill: counter },
		mark: { label: "question.mark" },
		score: { label: "question.score", fill: score },
	};
	const field = question.field;
	const correctChoices = selectCorrectChoices(question).map((choice) => ({
		field: field + ".choices[" + question.choices.indexOf(choice) + "].text",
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
}
