import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import { buildReadingQuestion } from "../../content/quiz/reading-question.mjs";
import {
	buildQuestionView,
	buildMissedAnswersView,
} from "../../../features/quiz/quiz.mjs";
import { renderQuestion } from "./question.mjs";
import { renderEndReport } from "./end-report.mjs";
import { renderQuizList } from "./home.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { renderChoiceFace } from "../../../../shared/controls/render-choice-face.mjs";

export function renderQuizHome({
	quizzes,
	services,
	iconAddress,
	unlisted,
	renderMasthead,
	drawing,
	renderLabelledWord,
	renderWord,
	formatWord,
}) {
	const rows = quizzes.map((quiz) => {
		const isAll = quiz.id === ALL_AREAS_SCOPE;
		const name = isAll ? formatWord("areas.all") : quiz.name;
		const iconAddresses = (quiz.icons ?? []).flatMap((id) =>
			services[id]?.icon ? [iconAddress + "aws/" + services[id].icon] : [],
		);
		const initial = iconAddresses.length ? "" : name.trim()[0].toUpperCase();
		return { ...quiz, isAll, name, iconAddresses, initial };
	});
	return renderQuizList({
		rows,
		unlisted,
		renderMasthead,
		drawing,
		renderLabelledWord,
		renderWord,
	});
}

export function renderQuizQuestion({
	question,
	index,
	total,
	services,
	renderMasthead,
	renderLabelledWord,
	renderWord,
	formatWord,
}) {
	const model = buildReadingQuestion(question, index, total);
	const view = buildQuestionView({
		question,
		order: question.choices.map((choice) => choice.id),
		services,
		required: model.correctChoices.length,
		formatWord,
		escape: formatHtmlText,
		field: model.field,
		staticReading: true,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
	});
	return renderQuestion({
		model,
		view,
		renderMasthead,
		renderLabelledWord,
		renderWord,
	});
}

export function renderQuizReport({
	result,
	questions,
	services,
	renderMasthead,
	renderLabelledWord,
	formatWord,
	renderCountedWord,
}) {
	const view = buildMissedAnswersView({
		result,
		questions,
		services,
		formatWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});
	return renderEndReport({
		right: result.right,
		missed: view.missed,
		missedCount: questions.length - result.right,
		total: questions.length,
		renderMasthead,
		renderLabelledWord,
		renderCountedWord,
	});
}
