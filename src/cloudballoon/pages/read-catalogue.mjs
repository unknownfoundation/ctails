// The page and the review examples use the same offered question pool.
import { playReviewSitting } from "../features/quiz/managers/review-sitting.mjs";
import { selectReviewCases } from "./review-cases.mjs";
import { SITE_CONFIG, REVIEW_CONFIG } from "./page-settings.mjs";
import { QUIZ_RULES } from "./quiz-rules.mjs";
import {
	catalogue,
	areaFiles,
	ABOUT_RECORD,
	SERVICE_GROUPS_BY_ID,
	SERVICES_BY_CARD_KEY,
	CATALOGUE_LABELS,
} from "./read-quiz-data.mjs";
import { prepareQuestionPool } from "../engine/question-pool.mjs";

export {
	ABOUT_RECORD,
	SERVICE_GROUPS_BY_ID,
	SERVICES_BY_CARD_KEY,
	CATALOGUE_LABELS,
};
const {
	AREA_NAMES: AREA_NAMES_BY_ID,
	partIds: AREA_PART_IDS,
	pool: QUESTION_POOL,
	unlistedFields,
	QUIZZES,
	QUIZ: DEFAULT_QUIZ_ROW,
	offeredAreas,
	parts,
} = prepareQuestionPool(
	catalogue,
	areaFiles,
	QUIZ_RULES.shouldOfferTwoAnswerQuestions,
	SITE_CONFIG.quiz,
);
export {
	AREA_NAMES_BY_ID,
	AREA_PART_IDS,
	QUESTION_POOL,
	unlistedFields,
	QUIZZES,
	DEFAULT_QUIZ_ROW,
};
export const {
	reviewCases: REVIEW_CASES_BY_STATE,
	QUESTIONS: REVIEW_QUESTIONS,
} = selectReviewCases(
	areaFiles,
	offeredAreas,
	parts,
	QUESTION_POOL.parts[DEFAULT_QUIZ_ROW.id].questions,
	REVIEW_CONFIG.length,
);
export const READING_REPORT = playReviewSitting(
	REVIEW_QUESTIONS,
	DEFAULT_QUIZ_ROW.id,
	QUIZ_RULES,
	REVIEW_CONFIG.misses,
);

export const READING_MISSED_COUNT =
	REVIEW_QUESTIONS.length - READING_REPORT.right;
