// The all-areas quiz is offered only when more than one area has eligible questions.
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import {
	countAvailableQuestions,
	selectCorrectChoices,
} from "../../../features/quiz/quiz.mjs";

export const countCorrectChoices = (question) =>
	selectCorrectChoices(question).length;

export function buildQuestionPool({
	catalogue,
	areaFiles,
	shouldOfferTwoAnswerQuestions,
	defaultArea,
}) {
	const eligibleAreas = shouldOfferTwoAnswerQuestions
		? areaFiles
		: areaFiles.map((area) => ({
				...area,
				questions: area.questions.filter(
					(question) => countCorrectChoices(question) === 1,
				),
			}));
	const areas = eligibleAreas.map(({ id, name, field, questions }) => ({
		id,
		name,
		field,
		ids: questions.map((question) => question.id),
	}));
	const areaNames = Object.fromEntries(
		areas.map(({ id, name, field }) => [id, { name, field }]),
	);
	const parts = Object.fromEntries(
		eligibleAreas.map((area) => [area.id, area]),
	);
	const partIds = catalogue.quizzes
		.filter((row) => row.id !== ALL_AREAS_SCOPE)
		.map((row) => row.id);
	const offeredAreas = partIds.filter((id) => parts[id].questions.length > 0);
	const offered = new Set(
		offeredAreas.length > 1 ? [ALL_AREAS_SCOPE, ...offeredAreas] : offeredAreas,
	);
	const pool = {
		areas,
		parts,
		rows: catalogue.quizzes
			.map((row) => row.id)
			.filter((id) => offered.has(id)),
	};
	const unlistedFields = areas.filter((area) => !pool.rows.includes(area.id));
	const quizzes = catalogue.quizzes
		.filter((row) => offered.has(row.id))
		.map((row) => {
			const questionCount = countAvailableQuestions(
				row.id,
				offeredAreas,
				(id) => parts[id].questions,
			);
			if (row.id === ALL_AREAS_SCOPE) return { ...row, questionCount };
			const area = areas.find((candidateArea) => candidateArea.id === row.id);
			return { ...area, ...row, questionCount };
		});
	const rows = quizzes.filter((row) => row.id !== ALL_AREAS_SCOPE);
	if (!rows.length)
		throw new Error("No Cloud Balloon area has eligible questions");
	const quiz = rows.find((row) => row.id === defaultArea) ?? rows[0];
	return {
		areaNames,
		partIds,
		pool,
		offeredAreas,
		parts,
		unlistedFields,
		quizzes,
		quiz,
	};
}
