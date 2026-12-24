// Retry re-enters startup with a freshly checked catalogue.
import { logError } from "../../../../shared/logger.mjs";
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import { SETUP_DIALOG_ID } from "../consts/quiz-selectors.mjs";
import {
	loadQuizSet,
	countQuestionsForRow,
	selectSetRow,
	set,
	showLoadState,
	showQuestionLoadFailure,
} from "./quiz-setup.mjs";
import { readCatalogue } from "../adapters/catalogue-reader.mjs";
import {
	visitSelection,
	quizCatalogue,
	findQuizRow,
	startQuizVisit,
	applyQuizTime,
	rows,
} from "./quiz-visit.mjs";
import { dialogState } from "./dialog-state.mjs";
import { hideOpenDialog, showDialog } from "./dialogs.mjs";
import {
	reviewParameters,
	rules,
	reviewState,
	parameters,
	world,
} from "../../../adapters/core.mjs";
import {
	reviewStates,
	dialogAt,
	showReviewSitting,
	requestedSeconds,
} from "./review-address.mjs";
import { openAbout } from "./about.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { paintQuizButtonsEnabled, paintQuizScreen } from "../views/screen.mjs";
function loadSetupPreview() {
	const sizeAt = Number(parameters.get(reviewParameters.steps));
	const poolSize =
		Number.isInteger(sizeAt) &&
		sizeAt >= REVIEW_ADDRESS.minimumStepsCount &&
		sizeAt < rules.length[0] &&
		visitSelection.row.dataset.area !== ALL_AREAS_SCOPE
			? Math.min(sizeAt, countQuestionsForRow(visitSelection.row))
			: null;
	return loadQuizSet(visitSelection.row, {
		poolSize,
		preview: ["loading", "failed"].includes(
			parameters.get(reviewParameters.load),
		)
			? parameters.get(reviewParameters.load)
			: null,
	});
}

export async function startVisit({ retry = false } = {}) {
	if (retry) showLoadState("loading");
	let loaded;
	try {
		loaded = await readCatalogue(rows.map((button) => button.dataset.area));
	} catch (error) {
		if (retry) {
			if (dialogState.dialog === set) showLoadState("failed");
			throw error;
		}
		logError(error);
		selectSetRow(visitSelection.row);
		if (dialogState.dialog !== set)
			showDialog(SETUP_DIALOG_ID, visitSelection.row);
		showLoadState("failed");
		showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
		paintQuizButtonsEnabled(rows);
		return;
	}
	if (dialogState.dialog === set) hideOpenDialog(false);
	startQuizVisit(
		loaded,
		reviewState === "setup"
			? Number(parameters.get(reviewParameters.length))
			: undefined,
	);
	if (rules.time.choices.includes(requestedSeconds))
		applyQuizTime(requestedSeconds);
	if (
		reviewStates.includes(reviewState) ||
		Object.hasOwn(quizCatalogue.reviewCases, reviewState)
	) {
		const example = quizCatalogue.reviewCases[reviewState];
		return loadQuizSet(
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
	if (reviewState === "setup") return loadSetupPreview();
}
