// Reports use the latest result of each question, including retried answers.
import { reportView } from "./missed-answers-presentation.mjs";
import { list, readServicesInPlay, sittingState } from "./sitting-state.mjs";
import {
	$,
	end,
	readDurationMs,
	put,
	say,
	sound,
	world,
} from "../../../adapters/core.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { stopClock } from "./answer-timer.mjs";
import { flight, publishScore } from "./quiz-flight.mjs";
import { paintReport, paintReportHeading } from "../views/report-markup.mjs";
import { paintQuestionList } from "../views/live-question.mjs";
import { paintScreen } from "../views/screen.mjs";
function drawReport(result) {
	const view = reportView({
		result,
		questions: sittingState.sitting.questions,
		services: readServicesInPlay(),
		say,
		word: say,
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
		put,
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
	publishScore();
	if (!isQuiet) {
		flight.beginEnding();
		if (result.summit) sound.play("summit", readDurationMs("--snd-note"));
		window.scrollTo({ top: 0 });
		$("#" + heading).focus({ preventScroll: true });
	}
}
