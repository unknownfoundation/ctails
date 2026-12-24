import { resolveLetterTileInitial } from "../../../../shared/words/service-name.mjs";
import { AWS_ICON_SUBDIRECTORY } from "../../../../shared/consts/icon-paths.mjs";
import { renderChoiceFace } from "../../../../shared/controls/render-choice-face.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import {
	buildMissedAnswersView,
	buildQuestionView,
} from "../../../features/quiz/quiz.mjs";
import { buildReadingQuestion } from "./reading-question.mjs";

export const buildQuizHomeRows = ({
	quizzes,
	services,
	iconAddress,
	formatWord,
}) => {
	const rows = quizzes.map((quiz) => {
		const isAll = quiz.id === ALL_AREAS_SCOPE;
		const name = isAll ? formatWord("areas.all") : quiz.name;
		const iconAddresses = quiz.icons.flatMap((id) =>
			services[id]?.icon
				? [`${iconAddress}${AWS_ICON_SUBDIRECTORY}/${services[id].icon}`]
				: [],
		);
		const initial = iconAddresses.length ? "" : resolveLetterTileInitial(name);
		return { ...quiz, isAll, name, iconAddresses, initial };
	});
	return rows;
};

export const buildReadingQuestionPresentation = ({
	question,
	index,
	total,
	services,
	formatWord,
}) => {
	const model = buildReadingQuestion(question, index, total);
	const view = buildQuestionView({
		question,
		order: question.choices.map((choice) => choice.id),
		services,
		required: model.correctChoices.length,
		formatWord,
		escape: formatHtmlText,
		staticReading: true,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
	});
	return { model, view };
};

export const buildReadingReportPresentation = ({
	result,
	questions,
	services,
	formatWord,
}) => {
	const view = buildMissedAnswersView({
		result,
		questions,
		services,
		formatWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});
	return {
		right: result.right,
		missed: view.missed,
		missedCount: result.missed.length,
		total: result.questionCount,
	};
};
