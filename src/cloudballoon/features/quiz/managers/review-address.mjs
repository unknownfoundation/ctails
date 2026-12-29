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

const NO_SCRIPT = "noscript";

const SETUP = "setup";

// The home and Set the quiz are the ordinary screens, so they keep the reader's own answers.
const ORDINARY_SCREENS = Object.freeze(["home", SETUP]);

const SITTING_STATES = Object.freeze([
	"question",
	"right",
	"wrong",
	"wrong140",
	"late",
	"end",
	"summit",
]);

const readReviewRequest = ({
	params: reviewParameters,
	reviewQuery: parameters,
}) => {
	return {
		state: parameters.get(reviewParameters.state),
		area: parameters.get(reviewParameters.area),
		dialog: parameters.get(reviewParameters.dialog),
		load: parameters.get(reviewParameters.load),
		notice: parameters.get(reviewParameters.notice),
		length: Number(parameters.get(reviewParameters.length)),
		position: Math.trunc(Number(parameters.get(reviewParameters.q))),
		seconds: Number(parameters.get(reviewParameters.time)),
		signal: Number(parameters.get(reviewParameters.signal)),
		steps: Number(parameters.get(reviewParameters.steps)),
		hasOnePick: parameters.get(reviewParameters.picked) === "1",
		hasSignal: parameters.has(reviewParameters.signal),
		isClean: parameters.has(reviewParameters.clean),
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

const showReviewSetup = async ({ steps, load }) => {
	const { row } = visitSelection;
	const isSmallPool =
		Number.isInteger(steps) &&
		steps >= REVIEW_ADDRESS.minimumStepsCount &&
		steps < rules.length[0] &&
		row.dataset.area !== ALL_AREAS_SCOPE;
	const poolSize = isSmallPool
		? Math.min(steps, resolveQuestionCountForRow(row))
		: null;
	if (!["loading", "failed"].includes(load))
		return applyQuizSetRequest(row, { poolSize });
	await showWaitingSetup(row, poolSize);
	if (load === "failed") showSetupLoadFailure(row, { poolSize });
};

const findReviewExample = (state) =>
	Object.hasOwn(quizCatalogue.reviewCases, state)
		? quizCatalogue.reviewCases[state]
		: undefined;

const findSittingRow = (area, example) => {
	const { row } = visitSelection;
	const isInNamedArea =
		area !== null &&
		quizCatalogue.areas[row.dataset.area]?.includes(example?.id);
	return example && !isInNamedArea ? findQuizRow(example.area) : row;
};

const showReviewScreen = (request, isMastheadLink) => {
	const { state, area, dialog, notice, seconds } = request;
	if (notice === "1") showLostAnswersNotice();
	if (notice === "unavailable") showStorageUnavailableNotice();
	selectQuizRow(findQuizRow(area) ?? visitSelection.row);
	if (rules.time.options.includes(seconds)) applyQuizTime(seconds);
	const example = findReviewExample(state);
	if (example || SITTING_STATES.includes(state))
		return loadSittingParts(findSittingRow(area, example), () =>
			showReviewSitting(request, { example, isMastheadLink }),
		);
	showQuizHome();
	if (dialog === "about") return openAbout();
	if (state === SETUP) return showReviewSetup(request);
};

export const resolveReviewOpening = (settings, isMastheadLink) => {
	if (!settings.reviewQuery.size)
		return { isScripted: true, hasEntrance: true, visit: {} };
	const request = readReviewRequest(settings);
	const { state, dialog, length } = request;
	return {
		isScripted: state !== NO_SCRIPT,
		hasEntrance: !(state || dialog),
		visit: {
			requestedLength: state === SETUP ? length : undefined,
			origin:
				state && !ORDINARY_SCREENS.includes(state)
					? buildAnswerMemory(window)
					: window,
			showOpening: () => showReviewScreen(request, isMastheadLink),
		},
	};
};
