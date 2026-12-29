// The one reader of a review address: it prepares the screen the address names and hands the ordinary start what differs from a plain visit.

import { buildAnswerMemory } from "../../../adapters/answer-history.mjs";
import { rules } from "../../../adapters/script-words.mjs";
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { openAbout } from "./about.mjs";
import {
	applyQuizSetRequest,
	listAreaIds,
	loadSittingParts,
	resolveQuestionCountForRow,
	showSetupLoadFailure,
} from "./quiz-setup.mjs";
import {
	applyQuizTime,
	findQuizRow,
	quizCatalogue,
	selectQuizRow,
	visitSelection,
} from "./quiz-visit.mjs";
import { showReviewSitting } from "./review-sitting.mjs";
import { showQuizHome } from "./start-visit.mjs";
import {
	showLostAnswersNotice,
	showStorageUnavailableNotice,
} from "./storage-notices.mjs";

const SETUP = "setup";

const readReviewRequest = ({
	params: reviewParameters,
	reviewQuery: parameters,
}) => {
	return {
		screen: parameters.get(reviewParameters.screen),
		state: parameters.get(reviewParameters.state),
		exampleName: parameters.get(reviewParameters.example),
		area: parameters.get(reviewParameters.area),
		dialog: parameters.get(reviewParameters.dialog),
		pause: parameters.get(reviewParameters.pause),
		loading: parameters.get(reviewParameters.loading),
		script: parameters.get(reviewParameters.script),
		notice: parameters.get(reviewParameters.notice),
		length: Number(parameters.get(reviewParameters["quiz-length"])),
		position: Number(parameters.get(reviewParameters["question-number"])),
		seconds: Number(parameters.get(reviewParameters["question-time"])),
		signal: Number(parameters.get(reviewParameters["seconds-left"])),
		available: Number(parameters.get(reviewParameters["questions-available"])),
		hasOnePick: parameters.get(reviewParameters["answers-picked"]) === "1",
		hasSignal: parameters.has(reviewParameters["seconds-left"]),
		isClean:
			parameters.get(reviewParameters["earlier-answers"]) === "all-right",
	};
};

// Set the quiz waits here for a part that never arrives.
const showWaitingSetup = (row, poolSize) =>
	new Promise((resolve, reject) => {
		const arrivingCount = Math.min(
			REVIEW_ADDRESS.loadingAreasCount,
			listAreaIds(row.dataset.area).length - 1,
		);
		let requestedCount = 0;
		const loadArea = () => {
			if (requestedCount++ < arrivingCount) return;
			resolve();
			return new Promise(() => undefined);
		};
		applyQuizSetRequest(row, { poolSize, loadArea }).catch(reject);
	});

const showReviewSetup = async ({ available, loading }) => {
	const { row } = visitSelection;
	const isSmallPool =
		Number.isInteger(available) &&
		available >= REVIEW_ADDRESS.minimumStepsCount &&
		available < rules.length[0] &&
		row.dataset.area !== ALL_AREAS_SCOPE;
	const poolSize = isSmallPool
		? Math.min(available, resolveQuestionCountForRow(row))
		: null;
	if (!["waiting", "failed"].includes(loading))
		return applyQuizSetRequest(row, { poolSize });
	await showWaitingSetup(row, poolSize);
	if (loading === "failed") showSetupLoadFailure(row, { poolSize });
};

const findReviewExample = (name) =>
	Object.hasOwn(quizCatalogue.reviewCases, name)
		? quizCatalogue.reviewCases[name]
		: undefined;

const findSittingRow = (area, example) => {
	const { row } = visitSelection;
	const isInNamedArea =
		area !== null &&
		quizCatalogue.areas[row.dataset.area]?.includes(example?.id);
	return example && !isInNamedArea ? findQuizRow(example.area) : row;
};

const showReviewScreen = (request, isMastheadLink) => {
	const { screen, area, dialog, notice, seconds, exampleName } = request;
	if (notice === "progress-lost") showLostAnswersNotice();
	if (notice === "storage-unavailable") showStorageUnavailableNotice();
	selectQuizRow(findQuizRow(area) ?? visitSelection.row);
	if (rules.time.options.includes(seconds)) applyQuizTime(seconds);
	const example = findReviewExample(exampleName);
	if (screen === "question" || screen === "report")
		return loadSittingParts(findSittingRow(area, example), () =>
			showReviewSitting(request, { example, isMastheadLink }),
		);
	showQuizHome();
	if (dialog === "about") return openAbout();
	if (screen === SETUP) return showReviewSetup(request);
};

export const resolveReviewOpening = (settings, isMastheadLink) => {
	if (!settings.reviewQuery.size)
		return { isScripted: true, hasEntrance: true, visit: {} };
	const request = readReviewRequest(settings);
	const { screen, dialog, length, script } = request;
	return {
		isScripted: script !== "off",
		hasEntrance: !(screen || dialog),
		visit: {
			requestedLength: screen === SETUP ? length : undefined,
			origin:
				screen === "question" || screen === "report"
					? buildAnswerMemory(window)
					: window,
			showOpening: () => showReviewScreen(request, isMastheadLink),
		},
	};
};
