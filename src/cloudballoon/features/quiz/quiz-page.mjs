import { prepareReadingQuestion } from "./managers/reading-question.mjs";
import { questionView } from "./managers/question-presentation.mjs";
import { reportView } from "./managers/missed-answers-presentation.mjs";
import { renderQuestion } from "./views/question.mjs";
import { renderEndReport } from "./views/end-report.mjs";
import { renderHome } from "./views/home.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../shared/sources/source-links.mjs";
import { renderChoiceFace } from "../../../shared/controls/render-choice-face.mjs";
import { cardKey } from "./engine/evidence.mjs";
import { freezeRecord } from "./engine/freeze-record.mjs";
import { playReviewSitting } from "./engine/review-sitting.mjs";
import { prepareQuestionPool } from "./engine/question-pool.mjs";
import { selectCorrectChoices } from "./engine/answer-choices.mjs";
import { renderDialogs } from "./views/dialogs.mjs";

export {
	cardKey,
	freezeRecord,
	playReviewSitting,
	prepareQuestionPool,
	selectCorrectChoices,
	renderDialogs,
};

export function renderQuizHome({
	quizzes,
	services,
	iconAddress,
	unlisted,
	renderMasthead,
	drawing,
	L,
	T,
	say,
}) {
	const rows = quizzes.map((quiz) => {
		const isAll = quiz.id === "all";
		const name = isAll ? say("areas.all") : quiz.name;
		const iconAddresses = (quiz.icons ?? []).flatMap((id) =>
			services[id]?.icon ? [iconAddress + "aws/" + services[id].icon] : [],
		);
		const initial = iconAddresses.length ? "" : name.trim()[0].toUpperCase();
		return { ...quiz, isAll, name, iconAddresses, initial };
	});
	return renderHome({ rows, unlisted, renderMasthead, drawing, L, T });
}

export function renderQuizQuestion({
	question,
	index,
	total,
	services,
	renderMasthead,
	L,
	T,
	say,
}) {
	const model = prepareReadingQuestion(question, index, total);
	const view = questionView({
		question,
		order: question.choices.map((choice) => choice.id),
		services,
		required: model.correctChoices.length,
		say,
		escape: formatHtmlText,
		field: model.field,
		staticReading: true,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
	});
	return renderQuestion({ model, view, renderMasthead, L, T });
}

export function renderQuizReport({
	result,
	questions,
	services,
	renderMasthead,
	L,
	say,
	counted,
}) {
	const view = reportView({
		result,
		questions,
		services,
		say,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});
	return renderEndReport({
		right: result.right,
		missed: view.missed,
		missedCount: questions.length - result.right,
		total: questions.length,
		renderMasthead,
		L,
		counted,
	});
}
