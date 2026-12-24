// Prepare the missed questions and their citations before drawing the report.

import { buildAnswerSourceLinks } from "../../../../shared/sources/source-policy.mjs";
import {
	buildAnswerLinks,
	buildMissedPicks,
	buildQuestionFieldReferences,
	resolveDistinctStatementText,
} from "../engine/evidence.mjs";
import { renderReportView } from "../views/report-markup.mjs";

const sentenceEnd = /[.!?]$/;

export const buildMissedAnswersView = ({
	result,
	questions,
	services,
	formatWord,
	escape: formatHtmlText,
	render,
}) => {
	const missed = result.missed.map((miss) => {
		const question = questions.find((candidate) => candidate.id === miss.id);
		const preparePick = buildMissedPicks(question, miss);
		const buildLinksForChoice = (index, explanation) =>
			buildAnswerSourceLinks(
				buildAnswerLinks({ question, index, explanation, services }),
			);
		const picks = miss.pickedIds.map((id) => {
			const pick = preparePick(id);
			const statementText = resolveDistinctStatementText(
				pick.choice.text,
				pick.statement,
			);
			const statementWord = sentenceEnd.test(pick.choice.text)
				? "pick.sentenceWithStatement"
				: "pick.withStatement";
			return {
				...pick,
				statementWord: statementText ? statementWord : null,
				hasStatement: Boolean(pick.statement),
				statementLinks: pick.statement
					? buildLinksForChoice(pick.index, "statement")
					: null,
				differenceLinks: pick.showsDifference
					? buildLinksForChoice(pick.index, "difference")
					: null,
			};
		});
		const correct = question.choices.flatMap((choice, index) =>
			choice.is_right
				? [
						{
							index,
							choice,
							statementText: resolveDistinctStatementText(
								choice.text,
								choice.statement?.text,
							),
							hasStatement: Boolean(choice.statement?.text),
							links: choice.statement?.text
								? buildLinksForChoice(index, "statement")
								: null,
						},
					]
				: [],
		);
		return {
			question,
			fieldReferences: buildQuestionFieldReferences(question),
			picks,
			correct,
			timed: result.timed.includes(question.id),
		};
	});
	return renderReportView({
		missed,
		formatWord,
		escape: formatHtmlText,
		render,
	});
};
