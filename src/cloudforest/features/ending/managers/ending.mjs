import {
	end,
	findElement,
	main,
	pageDocument,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { showGameProblem, showPartError } from "../../../adapters/notices.mjs";
import { scrollToPageTop } from "../../../adapters/page-lifecycle.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import { listRightNames } from "../../../shared/list-right-names.mjs";
import { paintPageScreen } from "../../../shared/page-screen.mjs";
import {
	formatGameName,
	formatWord,
	hasWord,
} from "../../../shared/script-word-book.mjs";
import { loadEnd } from "../adapters/end-part.mjs";
import {
	bindEndingActionListeners,
	readEndingHeading,
	readReplayControl,
} from "../adapters/ending-controls.mjs";
import {
	awardTimingsTenths,
	SOLO_AWARDS_WAVE_TENTHS,
	sharedSecondAwardsTenths,
	THREE_AWARD_PLACES_COUNT,
} from "../ending-awards.mjs";
import {
	calculateEndAwardTiming,
	readAwardBeat,
} from "../engine/award-timing.mjs";
import { buildEndingSummary } from "../engine/ending-summary.mjs";
import {
	isAwardMotionShown,
	isEndingScreenShown,
	paintAwardMotionEnd,
} from "../views/award-ceremony.mjs";
import {
	paintEndingVisibility,
	paintEndReport,
} from "../views/ending-report.mjs";
import { startEndCeremony, stopEndCeremonyTimers } from "./award-timing.mjs";

let endingPresentation;

let resolveTableArrangement;

let endDrawings;

let readPlayName;

let startReplayPosition;

let showGameChoice;

let applyPlayFocus;

const stopEndCeremony = () => {
	paintAwardMotionEnd(end);
	stopEndCeremonyTimers();
};

export const bindEnding = ({
	resolveArrangement,
	buildTableElement,
	readTableScene,
	formatPlaceLabel,
	readMissedCard,
	readPlayName: readPlayNameInput,
	buildOwlLineParts,
	startReplayPosition: startReplayPositionInput,
	showGameChoice: showGameChoiceInput,
	applyPlayFocus: applyPlayFocusInput,
}) => {
	resolveTableArrangement = resolveArrangement;
	endingPresentation = {
		buildTableElement,
		readTableScene,
		formatPlaceLabel,
		readMissedCard,
		buildOwlLineParts,
		formatWord,
		hasWord,
		formatGameName,
		findElement,
	};
	readPlayName = readPlayNameInput;
	startReplayPosition = startReplayPositionInput;
	showGameChoice = showGameChoiceInput;
	applyPlayFocus = applyPlayFocusInput;
};

export const applyReducedEndingMotion = () => {
	if (isAwardMotionShown(end)) paintAwardMotionEnd(end);
};

export const readEndingAction = () => {
	if (isAwardMotionShown(end)) return stopEndCeremony;
	if (isEndingScreenShown(main)) return readReplayControl(pageDocument);
};

export const showPlayReport = async (
	tablePosition,
	animateEnd = true,
	retrying = false,
) => {
	const names = Object.fromEntries(
		tablePosition.seats.map((row) => [row.id, readPlayName(row.id)]),
	);
	const result = buildEndingSummary(tablePosition, names);
	result.misses = result.misses.map((miss) => {
		const card = endingPresentation.readMissedCard(miss.id);
		if (!card) throw new Error(`No missed card ${miss.id}`);
		return { ...miss, card, rightNames: listRightNames(card) };
	});
	if (!end) {
		try {
			endDrawings = await loadEnd();
		} catch (error) {
			if (retrying) throw error;
			const startReportRetry = () =>
				showPlayReport(tablePosition, animateEnd, true);
			showPartError(error, showPlayReport, startReportRetry);
			return;
		}
	}
	const unit = animateEnd ? readMilliseconds("--award-unit") : null;
	const timing = paintEndReport({
		end,
		tablePosition,
		result,
		readTiming: (groups) => {
			const finish = animateEnd
				? gameData.shared.awards.durationMs / unit
				: undefined;
			const awardTiming = animateEnd
				? calculateEndAwardTiming(
						groups,
						{
							byPlaces: awardTimingsTenths,
							sharedSecond: sharedSecondAwardsTenths,
							soloWave: SOLO_AWARDS_WAVE_TENTHS,
							sharedPlaces: THREE_AWARD_PLACES_COUNT,
							firstPlace: tablePosition.rules.shared.firstPlace,
						},
						finish,
					)
				: null;
			const beats = groups.map((_value, index) =>
				readAwardBeat(awardTiming, groups.length - index - 1),
			);
			return { timing: awardTiming, beats };
		},
		presentation: { ...endingPresentation, drawings: endDrawings },
	});
	bindEndingActionListeners(
		pageDocument,
		() =>
			startReplayPosition().catch((error) =>
				showPartError(error, startReplayPosition, startReplayPosition),
			),
		() => showGameChoice().catch(showGameProblem),
	);
	paintEndingVisibility(end, tablePosition.game, tablePosition.seats.length);
	stopEndCeremony();
	paintPageScreen(main, PAGE_SCREEN.end);
	if (timing)
		startEndCeremony({
			timing,
			unit,
			isStacked: resolveTableArrangement(tablePosition).isStacked,
			placeCount: result.groups.length,
			hasWinner: result.winners.length > 0,
			stopEndCeremony,
		});
	scrollToPageTop();
	applyPlayFocus(readEndingHeading(pageDocument));
};
