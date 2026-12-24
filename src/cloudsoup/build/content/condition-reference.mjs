// A condition says when a fact's value holds. The records give it as a bare phrase, beside the value's text, which
// stands at `…text`; its field is that record's `…condition`.
const VALUE_TEXT = "text";

const CONDITION = "condition";

export const resolveConditionReference = (text) => {
	if (!text.ref.endsWith(`.${VALUE_TEXT}`))
		throw new Error(
			`a condition beside ${text.ref}: the value's field does not end in .${VALUE_TEXT}`,
		);
	return text.ref.slice(0, -VALUE_TEXT.length) + CONDITION;
};
