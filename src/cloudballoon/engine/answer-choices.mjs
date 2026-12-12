// Choice positions remain in the order of the delivered question.
export function selectCorrectChoices(question) {
	return question.choices.filter((choice) => choice.is_right);
}
