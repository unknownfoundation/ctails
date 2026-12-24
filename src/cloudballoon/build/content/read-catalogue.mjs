// The page and the review examples use the same offered question pool.
import { buildReviewSittingReport } from "../review-states/review-sitting.mjs";
import { buildQuestionPool } from "./quiz/question-pool.mjs";
import { selectReviewCases } from "../review-states/review-cases.mjs";
import { siteConfig, reviewConfig } from "./page-settings.mjs";
import { quizRules } from "./quiz-rules.mjs";
import {
	catalogueRecord,
	areaFiles,
	aboutRecord,
	serviceGroupsById,
	servicesByCardKey,
	catalogueLabels,
	leftOutReport,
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
	catalogueRecord,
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
		leftOutReport,
	);
export const readingReport = buildReviewSittingReport(
	reviewQuestions,
	defaultQuizRow.id,
	quizRules,
	reviewConfig.missPositionsIndex,
);
