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
} = buildQuestionPool({
	catalogue: catalogueRecord,
	areaFiles,
	shouldOfferTwoAnswerQuestions: quizRules.shouldOfferTwoAnswerQuestions,
	defaultArea: siteConfig.quiz,
});
export {
	areaNamesById,
	areaPartIds,
	questionPool,
	unlistedFields,
	quizzes,
	defaultQuizRow,
};
export const { reviewCases: reviewCasesByState, reviewQuestions } =
	selectReviewCases({
		areaFiles,
		offeredAreas,
		parts,
		homePool: questionPool.parts[defaultQuizRow.id].questions,
		length: reviewConfig.lengthCount,
		report: leftOutReport,
	});
export const readingReport = buildReviewSittingReport({
	questions: reviewQuestions,
	scope: defaultQuizRow.id,
	rules: quizRules,
	misses: reviewConfig.missPositionsIndex,
});
