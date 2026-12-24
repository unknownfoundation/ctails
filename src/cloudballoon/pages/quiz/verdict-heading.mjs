// A verdict heading names the outcome before the judged rows.
// Both the quiz and the specimen resolve the signs in their own document.
export const QUIZ_VERDICT_GLYPHS = `<path id="choice-right" d="M4 10.5 8.5 15 16 5.5"/>
<path id="choice-wrong" d="M5 5 15 15M15 5 5 15"/>`;

export const renderVerdictHeading = (state, words) => {
	return `<p class="verdict-say verdict-${state}" tabindex="-1">${words}</p>`;
};
