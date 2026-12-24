// Retry re-enters startup with a freshly checked catalogue.
import {
	openSet,
	poolSizeFor,
	selectSetRow,
	set,
	showLoadState,
	showQuestionLoadFailure,
} from "./quiz-setup.mjs";
import { readCatalogue } from "../adapters/catalogue-reader.mjs";
import {
	visitSelection,
	catalogue,
	findQuizRow,
	initializeQuizVisit,
	chooseQuizTime,
	rows,
} from "./quiz-visit.mjs";
import { dialogState } from "./dialog-state.mjs";
import { closeDialog, openDialog } from "./dialogs.mjs";
import {
	PARAM,
	RULES,
	frozen,
	params,
	world,
} from "../../../adapters/core.mjs";
import {
	REVIEW_STATES,
	dialogAt,
	openReview,
	requestedSeconds,
} from "./review-address.mjs";
import { openAbout } from "./about.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { paintQuizButtonsEnabled, paintScreen } from "../views/screen.mjs";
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
		console.error(error);
		selectSetRow(visitSelection.row);
		if (dialogState.dialog !== set) openDialog("d-set", visitSelection.row);
		showLoadState("failed");
		showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
		paintQuizButtonsEnabled(rows);
		return;
	}
	if (dialogState.dialog === set) closeDialog(false);
	initializeQuizVisit(
		loaded,
		frozen === "setup" ? Number(params.get(PARAM.length)) : undefined,
	);
	if (RULES.time.choices.includes(requestedSeconds))
		chooseQuizTime(requestedSeconds);
	if (
		REVIEW_STATES.includes(frozen) ||
		Object.hasOwn(catalogue.reviewCases, frozen)
	) {
		const example = catalogue.reviewCases[frozen];
		return openSet(
			example &&
				(!params.has(PARAM.area) ||
					!catalogue.areas[visitSelection.row.dataset.area]?.includes(
						example.id,
					))
				? findQuizRow(example.area)
				: visitSelection.row,
			{ onReady: openReview },
		);
	}
	paintScreen(world, "home");
	if (dialogAt === "about") return openAbout();
	if (frozen === "setup") {
		const sizeAt = Number(params.get(PARAM.steps));
		const poolSize =
			Number.isInteger(sizeAt) &&
			sizeAt >= REVIEW_ADDRESS.minimumSteps &&
			sizeAt < RULES.length[0] &&
			visitSelection.row.dataset.area !== "all"
				? Math.min(sizeAt, poolSizeFor(visitSelection.row))
				: null;
		return openSet(visitSelection.row, {
			poolSize,
			preview: ["loading", "failed"].includes(params.get(PARAM.load))
				? params.get(PARAM.load)
				: null,
		});
	}
}
