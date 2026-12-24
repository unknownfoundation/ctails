import { end, findElement, pageDocument, main } from "../../../board-page.mjs";
import {
	formatWord,
	hasWord,
	formatGameName,
} from "../../../adapters/script-words.mjs";
import { scrollToPageTop } from "../../../adapters/page-lifecycle.mjs";
import {
	bindEndingActionListeners,
	readEndingHeading,
} from "../adapters/ending-controls.mjs";
import {
	paintEndingScreen,
	paintEndReport,
	paintEndingVisibility,
	bindEndingDrawings,
} from "../views/ending-report.mjs";
import { readEnding } from "../views/ending-summary.mjs";
import { showPartError, showGameProblem } from "../../../adapters/parts.mjs";
import { loadEnd, readReplayControl } from "../adapters/end-part.mjs";
import {
	stopEndCeremonyTimers,
	calculateEndAwardTiming,
	selectAwardBeat,
	startEndCeremony,
} from "./award-timing.mjs";
import {
	paintAwardMotionEnd,
	isAwardMotionShown,
	isEndingScreenShown,
} from "../views/award-ceremony.mjs";
let endingPresentation;
let readPlayName;
let startReplayPosition;
let showGameChoice;
let focusPlay;

export function bindEnding({
	buildTableElement,
	readTableScene,
	formatPlaceLabel,
	readMissedCard,
	readPlayName: readPlayNameInput,
	buildOwlLineParts,
	startReplayPosition: startReplayPositionInput,
	showGameChoice: showGameChoiceInput,
	focusPlay: focusPlayInput,
}) {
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
	focusPlay = focusPlayInput;
}

function stopEndCeremony() {
	paintAwardMotionEnd(end);
	stopEndCeremonyTimers();
}

export const applyReducedEndingMotion = () => {
	if (isAwardMotionShown(end)) paintAwardMotionEnd(end);
};

export function readEndingAction() {
	if (isAwardMotionShown(end)) return stopEndCeremony;
	if (isEndingScreenShown(main)) return readReplayControl(pageDocument);
}

export async function showPlayReport(
	tablePosition,
	animateEnd = true,
	retrying = false,
) {
	const names = Object.fromEntries(
		tablePosition.seats.map((row) => [row.id, readPlayName(row.id)]),
	);
	const result = readEnding(tablePosition, names);
	if (!result) return;
	if (!end) {
		try {
			await loadEnd(bindEndingDrawings);
		} catch (error) {
			if (retrying) throw error;
			const runReportRetry = () =>
				showPlayReport(tablePosition, animateEnd, true);
			showPartError(error, showPlayReport, runReportRetry);
			return;
		}
	}
	const timing = paintEndReport({
		end,
		tablePosition,
		result,
		readTiming: (groups) => {
			const awardTiming = animateEnd ? calculateEndAwardTiming(groups) : null;
			const beats = groups.map((_value, index) =>
				selectAwardBeat(awardTiming, groups.length - index - 1),
			);
			return { timing: awardTiming, beats };
		},
		presentation: endingPresentation,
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
	paintEndingScreen(main);
	if (timing)
		startEndCeremony({
			timing,
			placeCount: result.groups.length,
			hasWinner: result.winners.length > 0,
			stopEndCeremony,
		});
	scrollToPageTop();
	focusPlay(readEndingHeading(pageDocument));
}
