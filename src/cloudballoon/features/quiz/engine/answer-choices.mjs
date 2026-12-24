// Choice positions remain in the order of the delivered question.
export const selectCorrectChoices = (question) => {
	return question.choices.filter((choice) => choice.is_right);
};

export const hasSeveralRequiredPicks = (required) => required > 1;

export const hasOneRequiredPick = (required) => required === 1;
