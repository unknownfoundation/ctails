// The page and the review examples use the same offered question pool.

import { buildBundledAssetCredits } from "../../../shared/windows/bundled-credits.mjs";
import { selectReviewCases } from "../review-states/review-cases.mjs";
import { buildReviewSittingReport } from "../review-states/review-sitting.mjs";
import { reviewConfig, siteConfig } from "./page-settings.mjs";
import { buildQuestionPool } from "./quiz/question-pool.mjs";
import { quizRules } from "./quiz-rules.mjs";
import {
	aboutRecord,
	areaFiles,
	catalogueRecord,
	leftOutReport,
} from "./read-quiz-data.mjs";

export const bundledAssetCredits = buildBundledAssetCredits(
	aboutRecord.assets,
	aboutRecord.aws,
);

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
	defaultArea: siteConfig.quiz,
});

export {
	areaNamesById,
	areaPartIds,
	defaultQuizRow,
	questionPool,
	quizzes,
	unlistedFields,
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
