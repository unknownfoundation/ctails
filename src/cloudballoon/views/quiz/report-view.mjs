// Builds missed-answer entries from the engine's draw and its latest results.
import {
	prepareMissedPicks,
	questionSource,
} from "../../managers/session/evidence.mjs";
import {
	answerLinks,
	explanationMark,
	questionField,
} from "./question-view.mjs";
import { fillMarkup, labelAttributes } from "../marked-words.mjs";

// the marks that end a sentence a choice is written as
const SENTENCE_END = /[.!?]$/;

export function reportView({
	result,
	questions,
	services,
	say,
	word = say,
	escape: escapeHtml,
	render,
}) {
	const missed = result.missed
		.map((miss) => {
			const q = questions.find((question) => question.id === miss.id);
			const text = (path, value) =>
				"<span" +
				questionField(q, path, escapeHtml) +
				">" +
				escapeHtml(value) +
				"</span>";
			const evidenceForPick = prepareMissedPicks(q, miss);
			const sources = (index, explanation) =>
				answerLinks({
					question: q,
					index,
					explanation,
					services,
					word,
					render,
					escape: escapeHtml,
				});
			const explanation = (index, kind, body, tag = "div") =>
				"<" +
				tag +
				explanationMark(index, kind, escapeHtml) +
				">" +
				body +
				sources(index, kind) +
				"</" +
				tag +
				">";
			function renderMissedPick(id) {
				const { index, choice, path, statement, showsDifference } =
					evidenceForPick(id);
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
							escapeHtml,
						) +
						">" +
						fillMarkup(escapeHtml(say(withStatement)), {
							choice: choiceText,
							statement: text(path + ".statement.text", statement),
						}) +
						"</p>"
					: '<p class="mi-pick">' + choiceText + "</p>";
				const shownPick = statement
					? explanation(index, "statement", pick)
					: pick;
				if (!showsDifference) return shownPick;
				return (
					shownPick +
					explanation(
						index,
						"difference",
						'<p class="mi-pick">' +
							text(path + ".difference.text", choice.difference.text) +
							"</p>",
					)
				);
			}
			const picks = miss.pickedIds.map(renderMissedPick).join("");
			const correct = q.choices.flatMap((choice, index) => {
				if (!choice.is_right) return [];
				const path = "choices[" + index + "]";
				const name = text(path + ".text", choice.text);
				const statement = choice.statement?.text;
				if (!statement) return ["<li>" + name + "</li>"];
				const body =
					name +
					(statement === choice.text
						? ""
						: "<p>" + text(path + ".statement.text", statement) + "</p>");
				return [explanation(index, "statement", body, "li")];
			});
			const timed = result.timed.includes(q.id);
			return (
				'<li class="is-missed' +
				(timed ? " is-time" : "") +
				'" data-question="' +
				escapeHtml(q.id) +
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
						escapeHtml(say("end.noAnswer")) +
						"</p>"
					: picks) +
				'<ul class="mi-correct">' +
				correct.join("") +
				"</ul></details></li>"
			);
		})
		.join("");
	return { missed };
}
