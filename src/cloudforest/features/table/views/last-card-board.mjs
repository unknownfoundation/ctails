// The verdict describes the penalty or the effect the actor can carry out.
export function renderLastCardBoard({ state, effects, words, question }) {
	const effect = effects
		.map(
			({ key, className, label, values }) =>
				'<p class="' +
				className +
				'"' +
				(label ? ' data-label="' + key + '"' : "") +
				">" +
				(values ? words(key, values, values.count) : words(key)) +
				"</p>",
		)
		.join("");
	return { state, html: "", question: question({ effect }) };
}
