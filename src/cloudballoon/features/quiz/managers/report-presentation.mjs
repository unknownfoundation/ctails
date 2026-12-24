// Reports use the latest result of each question, including retried answers.
import { reportView } from "../report-view.mjs";
import { list, sittingState } from "./sitting-state.mjs";
import {
	$,
	$$,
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
import { setScore } from "../../flight/managers/score-flight.mjs";
function drawReport(result) {
	const view = reportView({
		result,
		questions: sittingState.sitting.questions,
		services: sittingState.servicesInPlay,
		say,
		word: say,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});
	$(".missed", end).innerHTML = view.missed;
	$$(".e-up", end).forEach((element) => {
		put(element, "end.right", { count: result.right });
	});
	put($(".e-miss", end), "end.review", { count: result.missed.length });
}
export function showEnd(result, isQuiet) {
	stopClock();
	list.replaceChildren();
	world.dataset.state = result.summit ? "summit" : "end";
	end.setAttribute("aria-labelledby", result.summit ? "summit-h" : "end-h");
	drawReport(result);
	setScore();
	if (!isQuiet) {
		world.classList.add("ending");
		if (result.summit) sound.play("summit", readDurationMs("--snd-note"));
		window.scrollTo({ top: 0 });
		$(result.summit ? "#summit-h" : "#end-h").focus({ preventScroll: true });
	}
}
