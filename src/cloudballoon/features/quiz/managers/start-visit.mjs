// Startup reads the embedded catalogue before enabling the offered rows.

import {
	parameters,
	reviewParameters,
	reviewState,
} from "../../../adapters/address.mjs";
import { world } from "../../../adapters/page-elements.mjs";
import { rules } from "../../../adapters/script-words.mjs";
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import { readCatalogue } from "../adapters/catalogue-reader.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
import { openAbout } from "./about.mjs";
import {
	applyQuizSetRequest,
	resolveQuestionCountForRow,
} from "./quiz-setup.mjs";
import {
	applyQuizTime,
	findQuizRow,
	quizCatalogue,
	startQuizVisit,
	visitSelection,
} from "./quiz-visit.mjs";
import {
	dialogAt,
	requestedSeconds,
	reviewStates,
	showReviewSitting,
} from "./review-address.mjs";

const applySetupPreview = () => {
	const sizeAt = Number(parameters.get(reviewParameters.steps));
	const poolSize =
		Number.isInteger(sizeAt) &&
		sizeAt >= REVIEW_ADDRESS.minimumStepsCount &&
		sizeAt < rules.length[0] &&
		visitSelection.row.dataset.area !== ALL_AREAS_SCOPE
			? Math.min(sizeAt, resolveQuestionCountForRow(visitSelection.row))
			: null;
	return applyQuizSetRequest(visitSelection.row, {
		poolSize,
		preview: ["loading", "failed"].includes(
			parameters.get(reviewParameters.load),
		)
			? parameters.get(reviewParameters.load)
			: null,
	});
};

export const startVisit = async () => {
	const loaded = await readCatalogue();
	startQuizVisit(
		loaded,
		reviewState === "setup"
			? Number(parameters.get(reviewParameters.length))
			: undefined,
	);
	if (rules.time.options.includes(requestedSeconds))
		applyQuizTime(requestedSeconds);
	if (
		reviewStates.includes(reviewState) ||
		Object.hasOwn(quizCatalogue.reviewCases, reviewState)
	) {
		const example = quizCatalogue.reviewCases[reviewState];
		return applyQuizSetRequest(
			example &&
				!(
					parameters.has(reviewParameters.area) &&
					quizCatalogue.areas[visitSelection.row.dataset.area]?.includes(
						example.id,
					)
				)
				? findQuizRow(example.area)
				: visitSelection.row,
			{ onReady: showReviewSitting },
		);
	}
	paintQuizScreen(world, "home");
	if (dialogAt === "about") return openAbout();
	if (reviewState === "setup") return applySetupPreview();
};
