// Static reading and the live quiz prepare the same question markup.
import { selectCorrectChoices } from "../../engine/answer-choices.mjs";
import {
	prepareVerdictReason,
	prepareAnswerLinks,
	prepareVerdictAnswerLinks,
} from "../../engine/evidence.mjs";
import { renderWebSearch } from "../../../shared/sources/render-web-search.mjs";
import {
	explanationMark,
	factLines,
	renderQuestionView,
} from "./views/question-markup.mjs";

export { explanationMark, factLines };

export function questionView({
	question,
	order,
	services,
	say,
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
		word: say,
		render,
		escape: formatHtmlText,
	};
	const links = verdict && verdictAnswerLinks({ ...common, order, verdict });
	const reasons = verdict
		? question.choices.map((_, index) => prepareVerdictReason(question, index))
		: null;
	const staticLinks = staticReading
		? new Map(
				question.choices.flatMap((choice, index) =>
					choice.statement?.text || choice.facts.length
						? [[index, prepareAnswerLinks({ question, index, services })]]
						: [],
				),
			)
		: null;
	return renderQuestionView({
		...markup,
		question,
		order,
		required,
		say,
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
		...prepareAnswerLinks(input),
		webSearch,
		compact: Boolean(webSearch),
		word,
		escape: formatHtmlText,
	});
}

export function verdictAnswerLinks({
	word,
	render,
	escape: formatHtmlText,
	...input
}) {
	return new Map(
		prepareVerdictAnswerLinks(input).map(([index, { subject, ...sources }]) => {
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
