// The all-areas quiz is offered only when more than one area has eligible questions.
import { countAvailableQuestions } from "./quiz-availability.mjs";
import { selectCorrectChoices } from "./answer-choices.mjs";
export function prepareQuestionPool(
	catalogue,
	areaFiles,
	shouldOfferTwoAnswerQuestions,
	defaultArea,
) {
	const countCorrectChoices = (question) =>
		selectCorrectChoices(question).length;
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
		ids: questions.map((q) => q.id),
	}));
	const AREA_NAMES = Object.fromEntries(
		areas.map(({ id, name, field }) => [id, { name, field }]),
	);
	const parts = Object.fromEntries(
		eligibleAreas.map((area) => [area.id, area]),
	);
	const partIds = catalogue.quizzes
		.filter((row) => row.id !== "all")
		.map((row) => row.id);
	const offeredAreas = partIds.filter((id) => parts[id].questions.length > 0);
	const offered = new Set(
		offeredAreas.length > 1 ? ["all", ...offeredAreas] : offeredAreas,
	);
	const pool = {
		areas,
		parts,
		rows: catalogue.quizzes
			.map((row) => row.id)
			.filter((id) => offered.has(id)),
	};
	const unlistedFields = areas.filter((area) => !pool.rows.includes(area.id));
	const QUIZZES = catalogue.quizzes
		.filter((row) => offered.has(row.id))
		.map((row) => {
			const questionCount = countAvailableQuestions(
				row.id,
				offeredAreas,
				(id) => parts[id].questions,
			);
			if (row.id === "all") return { ...row, questionCount };
			const area = areas.find((area) => area.id === row.id);
			return { ...area, ...row, questionCount };
		});
	const rows = QUIZZES.filter((row) => row.id !== "all");
	if (!rows.length)
		throw new Error("No Cloud Balloon area has eligible questions");
	const QUIZ = rows.find((row) => row.id === defaultArea) ?? rows[0];
	return {
		AREA_NAMES,
		partIds,
		pool,
		offeredAreas,
		parts,
		unlistedFields,
		QUIZZES,
		QUIZ,
	};
}
