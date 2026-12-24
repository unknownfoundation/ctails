import { end, $, pageDocument, main } from "../../../board-page.mjs";
import { word, knowsWord, gameName } from "../../../adapters/script-words.mjs";
import { scrollToPageTop } from "../../../adapters/page-lifecycle.mjs";
import {
	writeEndingActionListeners,
	readEndingHeading,
} from "../adapters/ending-controls.mjs";
import {
	enterEndingScreen,
	paintEndReport,
	revealEnding,
	setEndingDrawings,
} from "../views/ending-report.mjs";
import { readEnding } from "../views/ending-summary.mjs";
import { showPartError, showGameProblem } from "../../../adapters/parts.mjs";
import { loadEnd, readReplayControl } from "../adapters/end-part.mjs";
import {
	cancelEndCeremonyTimers,
	endAwardTiming,
	selectAwardBeat,
	startEndCeremony,
} from "./award-timing.mjs";
import {
	clearAwardMotion,
	isAwardMotionShown,
	isEndingScreenShown,
} from "../views/award-ceremony.mjs";
let endingPresentation;
let playName;
let replayPosition;
let returnToGameChoice;
let focusPlay;

export function connectEnding({
	playElement: createElement,
	readTableScene: readEndingScene,
	placeLabel: readPlaceLabel,
	readMissedCard: readCard,
	playName: readSeatName,
	owlLineParts: renderOwlPrompt,
	replayPosition: replayTable,
	returnToGameChoice: leaveTable,
	focusPlay: focusEnding,
}) {
	endingPresentation = {
		playElement: createElement,
		readTableScene: readEndingScene,
		placeLabel: readPlaceLabel,
		readMissedCard: readCard,
		owlLineParts: renderOwlPrompt,
		word,
		knowsWord,
		gameName,
		$,
	};
	playName = readSeatName;
	replayPosition = replayTable;
	returnToGameChoice = leaveTable;
	focusPlay = focusEnding;
}

function finishEndCeremony() {
	clearAwardMotion(end);
	cancelEndCeremonyTimers();
}

export function readEndingAction() {
	if (isAwardMotionShown(end)) return finishEndCeremony;
	if (isEndingScreenShown(main)) return readReplayControl(pageDocument);
}

export async function showPlayReport(
	tablePosition,
	animateEnd = true,
	retrying = false,
) {
	const names = Object.fromEntries(
		tablePosition.seats.map((row) => [row.id, playName(row.id)]),
	);
	const result = readEnding(tablePosition, names);
	if (!result) return;
	if (!end) {
		try {
			await loadEnd(setEndingDrawings);
		} catch (error) {
			if (retrying) throw error;
			const retry = () => showPlayReport(tablePosition, animateEnd, true);
			showPartError(error, showPlayReport, retry);
			return;
		}
	}
	const timing = paintEndReport(
		end,
		tablePosition,
		result,
		(groups) => {
			const timing = animateEnd ? endAwardTiming(groups) : null;
			const beats = groups.map((_, index) =>
				selectAwardBeat(timing, groups.length - index - 1),
			);
			return { timing, beats };
		},
		endingPresentation,
	);
	writeEndingActionListeners(
		pageDocument,
		() =>
			replayPosition().catch((error) =>
				showPartError(error, replayPosition, replayPosition),
			),
		() => returnToGameChoice().catch(showGameProblem),
	);
	revealEnding(end, tablePosition.game, tablePosition.seats.length);
	finishEndCeremony();
	enterEndingScreen(main);
	if (timing)
		startEndCeremony(
			timing,
			result.groups.length,
			result.winners.length > 0,
			finishEndCeremony,
		);
	scrollToPageTop();
	focusPlay(readEndingHeading(pageDocument));
}
