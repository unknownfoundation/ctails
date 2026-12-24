// The page and the review examples use the same offered question pool.
import { playReviewSitting, buildQuestionPool } from "./quiz/quiz-page.mjs";
import { selectReviewCases } from "./review-cases.mjs";
import { siteConfig, reviewConfig } from "./page-settings.mjs";
import { quizRules } from "./quiz-rules.mjs";
import {
	catalogue,
	areaFiles,
	aboutRecord,
	serviceGroupsById,
	servicesByCardKey,
	catalogueLabels,
} from "./read-quiz-data.mjs";

export { aboutRecord, serviceGroupsById, servicesByCardKey, catalogueLabels };
const {
	areaNames: areaNamesById,
	partIds: areaPartIds,
	pool: questionPool,
	unlistedFields,
	quizzes,
	quiz: defaultQuizRow,
	offeredAreas,
	parts,
} = buildQuestionPool(
	catalogue,
	areaFiles,
	quizRules.shouldOfferTwoAnswerQuestions,
	siteConfig.quiz,
);
export {
	areaNamesById,
	areaPartIds,
	questionPool,
	unlistedFields,
	quizzes,
	defaultQuizRow,
};
export const { reviewCases: reviewCasesByState, reviewQuestions } =
	selectReviewCases(
		areaFiles,
		offeredAreas,
		parts,
		questionPool.parts[defaultQuizRow.id].questions,
		reviewConfig.lengthCount,
	);
export const readingReport = playReviewSitting(
	reviewQuestions,
	defaultQuizRow.id,
	quizRules,
	reviewConfig.missPositionsIndex,
);
