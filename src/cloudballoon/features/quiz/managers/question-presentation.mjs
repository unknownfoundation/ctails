// Static reading and the live quiz prepare the same question markup.
import {
	hasSeveralRequiredPicks,
	selectCorrectChoices,
} from "../engine/answer-choices.mjs";
import {
	buildVerdictReason,
	buildAnswerLinks,
	buildVerdictAnswerLinks,
	buildQuestionFieldReferences,
	resolveDistinctStatementText,
} from "../engine/evidence.mjs";
import { buildAnswerSourceLinks } from "../../../../shared/sources/source-policy.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import { buildWebSearchLink } from "../../../../shared/sources/web-search.mjs";
import { renderQuestionView } from "../views/question-markup.mjs";

export const buildRenderedVerdictLinks = ({
	word,
	render,
	escape: formatHtmlText,
	...input
}) => {
	return new Map(
		buildVerdictAnswerLinks(input).map(([index, { subject, ...sources }]) => {
			const webSearch = subject
				? renderWebSearch({
						link: buildWebSearchLink(subject, subject, word),
						escape: formatHtmlText,
					})
				: undefined;
			return [
				index,
				render({
					sources: buildAnswerSourceLinks(sources),
					webSearch,
					compact: Boolean(webSearch) && !sources.namedCards,
					word,
					escape: formatHtmlText,
				}),
			];
		}),
	);
};

export const buildQuestionView = ({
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
}) => {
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
						? [
								[
									index,
									choice.statement
										? buildAnswerSourceLinks(
												buildAnswerLinks({ question, index, services }),
											)
										: [],
								],
							]
						: [],
				),
			)
		: null;
	return renderQuestionView({
		...markup,
		question,
		order,
		pickCount: hasSeveralRequiredPicks(required)
			? { word: "question.pickCount", count: required }
			: null,
		staticStatements: staticReading
			? new Map(
					question.choices.map((choice, index) => [
						index,
						resolveDistinctStatementText(choice.text, choice.statement?.text),
					]),
				)
			: null,
		fieldReferences: buildQuestionFieldReferences(question),
		formatWord,
		escape: formatHtmlText,
		render,
		staticReading,
		staticLinks,
		links,
		reasons,
	});
};
