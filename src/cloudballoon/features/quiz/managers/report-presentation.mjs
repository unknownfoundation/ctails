// Reports use the latest result of each question, including retried answers.
import { buildReportView } from "./missed-answers-presentation.mjs";
import { list, readServicesInPlay, sittingState } from "./sitting-state.mjs";
import {
	findElement,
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
import { flight, paintCurrentScore } from "./quiz-flight.mjs";
import { paintReport, paintReportHeading } from "../views/report-markup.mjs";
import { paintQuestionList } from "../views/live-question.mjs";
import { paintScreen } from "../views/screen.mjs";
function drawReport(result) {
	const view = buildReportView({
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
	const heading = screen + "-h";
	paintScreen(world, screen);
	paintReportHeading(end, heading);
	drawReport(result);
	paintCurrentScore();
	if (!isQuiet) {
		flight.startEnding();
		if (result.summit)
			sound.play("summit", readDurationMilliseconds("--snd-note"));
		window.scrollTo({ top: 0 });
		findElement("#" + heading).focus({ preventScroll: true });
	}
}
