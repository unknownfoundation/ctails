// Prepare the missed questions and their citations before drawing the report.
import { buildAnswerLinks, buildMissedPicks } from "../engine/evidence.mjs";
import { renderReportView } from "../views/report-markup.mjs";

export function buildMissedAnswersView({
	result,
	questions,
	services,
	formatWord,
	word = formatWord,
	escape: formatHtmlText,
	render,
}) {
	const missed = result.missed.map((miss) => {
		const question = questions.find((candidate) => candidate.id === miss.id);
		const preparePick = buildMissedPicks(question, miss);
		const buildLinksForChoice = (index, explanation) =>
			buildAnswerLinks({ question, index, explanation, services });
		const picks = miss.pickedIds.map((id) => {
			const pick = preparePick(id);
			return {
				...pick,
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
							links: choice.statement?.text
								? buildLinksForChoice(index, "statement")
								: null,
						},
					]
				: [],
		);
		return {
			question,
			picks,
			correct,
			timed: result.timed.includes(question.id),
		};
	});
	return renderReportView({
		missed,
		formatWord,
		word,
		escape: formatHtmlText,
		render,
	});
}
