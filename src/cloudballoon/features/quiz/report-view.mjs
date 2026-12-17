// Prepare the missed questions and their citations before drawing the report.
import {
	prepareAnswerLinks,
	prepareMissedPicks,
} from "../../engine/evidence.mjs";
import { renderReportView } from "./views/report-markup.mjs";

export function reportView({
	result,
	questions,
	services,
	say,
	word = say,
	escape: formatHtmlText,
	render,
}) {
	const missed = result.missed.map((miss) => {
		const question = questions.find((candidate) => candidate.id === miss.id);
		const preparePick = prepareMissedPicks(question, miss);
		const linksFor = (index, explanation) =>
			prepareAnswerLinks({ question, index, explanation, services });
		const picks = miss.pickedIds.map((id) => {
			const pick = preparePick(id);
			return {
				...pick,
				statementLinks: pick.statement
					? linksFor(pick.index, "statement")
					: null,
				differenceLinks: pick.showsDifference
					? linksFor(pick.index, "difference")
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
								? linksFor(index, "statement")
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
		say,
		word,
		escape: formatHtmlText,
		render,
	});
}
