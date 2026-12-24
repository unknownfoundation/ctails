// Draw the latest missed answers with their prepared evidence.
import { buildQuestionSource } from "../engine/evidence.mjs";
import {
	renderExplanationMark,
	renderQuestionField,
} from "./question-markup.mjs";
import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../shared/marked-words.mjs";

// the marks that end a sentence a choice is written as
const sentenceEnd = /[.!?]$/;

export function renderReportView({
	missed,
	formatWord,
	word,
	escape: formatHtmlText,
	render,
}) {
	const markup = missed
		.map(({ question, picks, correct, timed }) => {
			const renderFieldText = (path, value) =>
				"<span" +
				renderQuestionField({ question, path, formatHtmlText }) +
				">" +
				formatHtmlText(value) +
				"</span>";
			const renderExplanation = ({ index, kind, body, links, tag = "div" }) =>
				"<" +
				tag +
				renderExplanationMark(index, kind, formatHtmlText) +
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
				const choiceText = renderFieldText(`${path}.text`, choice.text);
				const choiceField = buildQuestionSource(question, `${path}.text`);
				// a pick that already ends its sentence is followed by the statement as a sentence of its own, never by a colon
				const withStatement = sentenceEnd.test(choice.text)
					? "pick.sentenceWithStatement"
					: "pick.withStatement";
				const addsStatement = statement && statement !== choice.text;
				const pick = addsStatement
					? '<p class="missed-pick"' +
						renderLabelAttributes(
							withStatement,
							choiceField && {
								choice: { field: choiceField },
								statement: {
									field: buildQuestionSource(
										question,
										`${path}.statement.text`,
									),
								},
							},
							formatHtmlText,
						) +
						">" +
						renderFilledMarkup(formatHtmlText(formatWord(withStatement)), {
							choice: choiceText,
							statement: renderFieldText(`${path}.statement.text`, statement),
						}) +
						"</p>"
					: `<p class="missed-pick">${choiceText}</p>`;
				const shownPick = statement
					? renderExplanation({
							index,
							kind: "statement",
							body: pick,
							links: statementLinks,
						})
					: pick;
				if (!differenceLinks) return shownPick;
				return (
					shownPick +
					renderExplanation({
						index,
						kind: "difference",
						body:
							'<p class="missed-pick">' +
							renderFieldText(
								`${path}.difference.text`,
								choice.difference.text,
							) +
							"</p>",
						links: differenceLinks,
					})
				);
			}
			const renderedPicks = picks.map(renderMissedPick).join("");
			const renderedCorrect = correct.map(({ choice, index, links }) => {
				const path = `choices[${index}]`;
				const name = renderFieldText(`${path}.text`, choice.text);
				const statement = choice.statement?.text;
				if (!statement) return `<li>${name}</li>`;
				const body =
					name +
					(statement === choice.text
						? ""
						: "<p>" +
							renderFieldText(`${path}.statement.text`, statement) +
							"</p>");
				return renderExplanation({
					index,
					kind: "statement",
					body,
					links,
					tag: "li",
				});
			});
			return (
				'<li class="is-missed' +
				(timed ? " is-time" : "") +
				'" data-question="' +
				formatHtmlText(question.id) +
				'"><details><summary class="missed-stem">' +
				[
					question.situation &&
						renderFieldText("situation", question.situation),
					question.ask && renderFieldText("ask", question.ask),
				]
					.filter(Boolean)
					.join(" ") +
				"</summary>" +
				(timed
					? '<p class="missed-time" data-label="end.noAnswer">' +
						formatHtmlText(formatWord("end.noAnswer")) +
						"</p>"
					: renderedPicks) +
				'<ul class="missed-correct">' +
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

export function paintReport(
	end,
	{ missed, rightCount, missedCount },
	writeWord,
) {
	end.querySelector(".missed").innerHTML = missed;
	for (const element of end.querySelectorAll(".e-up")) {
		writeWord(element, "end.right", { count: rightCount });
	}
	writeWord(end.querySelector(".e-miss"), "end.review", { count: missedCount });
}
