// The report brings the sitting's results, screen, focus and flight together when a sitting ends.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import {
	end,
	focusQuizHeading,
	scrollQuizToTop,
	readQuizElement,
	world,
} from "../../../adapters/page-elements.mjs";
import { formatWord, writeWord } from "../../../adapters/script-words.mjs";
import { sound } from "../../../adapters/sound-cues.mjs";
import { readDurationMilliseconds } from "../../../adapters/token-reads.mjs";
import { paintQuestionList } from "../views/live-question.mjs";
import { paintReport, paintReportHeading } from "../views/report-markup.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
import { stopClock } from "./answer-timer.mjs";
import { buildMissedAnswersView } from "./missed-answers-presentation.mjs";
import {
	flight,
	resolveReportFlightScreen,
	showCurrentScore,
} from "./quiz-flight.mjs";
import { list, readServicesInPlay, sittingState } from "./sitting-state.mjs";

const showReportCards = (result) => {
	const view = buildMissedAnswersView({
		result,
		questions: sittingState.sitting.questions,
		services: readServicesInPlay(),
		formatWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});
	paintReport(
		end,
		{
			missed: view.missed,
			rightCount: result.right,
			missedCount: result.missed.length,
		},
		writeWord,
	);
};

export const showEnd = (result, isQuiet) => {
	stopClock();
	paintQuestionList(list);
	const screen = resolveReportFlightScreen();
	const heading = `${screen}-heading`;
	paintQuizScreen(world, screen);
	paintReportHeading(end, heading);
	showReportCards(result);
	showCurrentScore();
	if (!isQuiet) {
		flight.startEnding();
		if (screen === "summit")
			sound.play("summit", readDurationMilliseconds("--sound-note"));
		scrollQuizToTop();
		focusQuizHeading(readQuizElement(`#${heading}`));
	}
};
