// Static reading and the live quiz prepare the same question markup.
import { selectCorrectChoices } from "../engine/answer-choices.mjs";
import {
	buildVerdictReason,
	buildAnswerLinks,
	buildVerdictAnswerLinks,
} from "../engine/evidence.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import {
	renderExplanationMark,
	renderFactLines,
	renderQuestionView,
} from "../views/question-markup.mjs";

export { renderExplanationMark, renderFactLines };

export function buildQuestionView({
	question,
	order,
	services,
	formatWord,
	escape: formatHtmlText,
	render,
	staticReading = false,
	verdict = null,
	required = selectCorrectChoices(question).length,
	...markup
}) {
	const common = {
		question,
		services,
		word: formatWord,
		render,
		escape: formatHtmlText,
	};
	const links =
		verdict && buildRenderedVerdictLinks({ ...common, order, verdict });
	const reasons = verdict
		? question.choices.map((_choice, index) =>
				buildVerdictReason(question, index),
			)
		: null;
	const staticLinks = staticReading
		? new Map(
				question.choices.flatMap((choice, index) =>
					choice.statement?.text || choice.facts.length
						? [[index, buildAnswerLinks({ question, index, services })]]
						: [],
				),
			)
		: null;
	return renderQuestionView({
		...markup,
		question,
		order,
		required,
		formatWord,
		escape: formatHtmlText,
		render,
		staticReading,
		staticLinks,
		links,
		reasons,
	});
}

// The family renderer draws only the citations selected by the evidence owner.
export function answerLinks({
	word,
	render,
	escape: formatHtmlText,
	webSearch,
	...input
}) {
	return render({
		...buildAnswerLinks(input),
		webSearch,
		compact: Boolean(webSearch),
		word,
		escape: formatHtmlText,
	});
}

export function buildRenderedVerdictLinks({
	word,
	render,
	escape: formatHtmlText,
	...input
}) {
	return new Map(
		buildVerdictAnswerLinks(input).map(([index, { subject, ...sources }]) => {
			const webSearch = subject
				? renderWebSearch({ subject, word, escape: formatHtmlText })
				: undefined;
			return [
				index,
				render({
					...sources,
					webSearch,
					compact: Boolean(webSearch) && !sources.namedCards,
					word,
					escape: formatHtmlText,
				}),
			];
		}),
	);
}
