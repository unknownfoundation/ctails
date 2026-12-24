// Draw the latest missed answers with their prepared evidence.
import { questionSource } from "../engine/evidence.mjs";
import { explanationMark, questionField } from "./question-markup.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";

// the marks that end a sentence a choice is written as
const SENTENCE_END = /[.!?]$/;

export function renderReportView({
	missed,
	say,
	word,
	escape: formatHtmlText,
	render,
}) {
	const markup = missed
		.map(({ question: q, picks, correct, timed }) => {
			const text = (path, value) =>
				"<span" +
				questionField(q, path, formatHtmlText) +
				">" +
				formatHtmlText(value) +
				"</span>";
			const explanation = (index, kind, body, links, tag = "div") =>
				"<" +
				tag +
				explanationMark(index, kind, formatHtmlText) +
				">" +
				body +
				render({
					...links,
					webSearch: undefined,
					compact: false,
					word,
					escape: formatHtmlText,
				}) +
				"</" +
				tag +
				">";
			function renderMissedPick({
				index,
				choice,
				path,
				statement,
				statementLinks,
				differenceLinks,
			}) {
				const choiceText = text(path + ".text", choice.text);
				const choiceField = questionSource(q, path + ".text");
				// a pick that already ends its sentence is followed by the statement as a sentence of its own, never by a colon
				const withStatement = SENTENCE_END.test(choice.text)
					? "pick.sentenceWithStatement"
					: "pick.withStatement";
				const addsStatement = statement && statement !== choice.text;
				const pick = addsStatement
					? '<p class="mi-pick"' +
						labelAttributes(
							withStatement,
							choiceField && {
								choice: { field: choiceField },
								statement: {
									field: questionSource(q, path + ".statement.text"),
								},
							},
							formatHtmlText,
						) +
						">" +
						fillMarkup(formatHtmlText(say(withStatement)), {
							choice: choiceText,
							statement: text(path + ".statement.text", statement),
						}) +
						"</p>"
					: '<p class="mi-pick">' + choiceText + "</p>";
				const shownPick = statement
					? explanation(index, "statement", pick, statementLinks)
					: pick;
				if (!differenceLinks) return shownPick;
				return (
					shownPick +
					explanation(
						index,
						"difference",
						'<p class="mi-pick">' +
							text(path + ".difference.text", choice.difference.text) +
							"</p>",
						differenceLinks,
					)
				);
			}
			const renderedPicks = picks.map(renderMissedPick).join("");
			const renderedCorrect = correct.map(({ choice, index, links }) => {
				const path = "choices[" + index + "]";
				const name = text(path + ".text", choice.text);
				const statement = choice.statement?.text;
				if (!statement) return "<li>" + name + "</li>";
				const body =
					name +
					(statement === choice.text
						? ""
						: "<p>" + text(path + ".statement.text", statement) + "</p>");
				return explanation(index, "statement", body, links, "li");
			});
			return (
				'<li class="is-missed' +
				(timed ? " is-time" : "") +
				'" data-question="' +
				formatHtmlText(q.id) +
				'"><details><summary class="mi-stem">' +
				[
					q.situation && text("situation", q.situation),
					q.ask && text("ask", q.ask),
				]
					.filter(Boolean)
					.join(" ") +
				"</summary>" +
				(timed
					? '<p class="mi-time" data-label="end.noAnswer">' +
						formatHtmlText(say("end.noAnswer")) +
						"</p>"
					: renderedPicks) +
				'<ul class="mi-correct">' +
				renderedCorrect.join("") +
				"</ul></details></li>"
			);
		})
		.join("");
	return { missed: markup };
}

export function paintReportHeading(end, heading) {
	end.setAttribute("aria-labelledby", heading);
}

export function paintReport(end, { missed, rightCount, missedCount }, put) {
	end.querySelector(".missed").innerHTML = missed;
	for (const element of end.querySelectorAll(".e-up")) {
		put(element, "end.right", { count: rightCount });
	}
	put(end.querySelector(".e-miss"), "end.review", { count: missedCount });
}
