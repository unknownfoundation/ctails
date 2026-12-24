// The report brings the sitting's results, screen, focus and flight together when a sitting ends.
import { buildMissedAnswersView } from "./missed-answers-presentation.mjs";
import { list, readServicesInPlay, sittingState } from "./sitting-state.mjs";
import {
	readQuizElement,
	end,
	readDurationMilliseconds,
	writeWord,
	formatWord,
	sound,
	world,
} from "../../../adapters/core.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { stopClock } from "./answer-timer.mjs";
import { flight, showCurrentScore } from "./quiz-flight.mjs";
import { paintReport, paintReportHeading } from "../views/report-markup.mjs";
import { paintQuestionList } from "../views/live-question.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
function showReportCards(result) {
	const view = buildMissedAnswersView({
		result,
		questions: sittingState.sitting.questions,
		services: readServicesInPlay(),
		formatWord,
		word: formatWord,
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
}
export function showEnd(result, isQuiet) {
	stopClock();
	paintQuestionList(list);
	const screen = result.summit ? "summit" : "end";
	const heading = `${screen}-heading`;
	paintQuizScreen(world, screen);
	paintReportHeading(end, heading);
	showReportCards(result);
	showCurrentScore();
	if (!isQuiet) {
		flight.startEnding();
		if (result.summit)
			sound.play("summit", readDurationMilliseconds("--sound-note"));
		window.scrollTo({ top: 0 });
		readQuizElement(`#${heading}`).focus({ preventScroll: true });
	}
}
