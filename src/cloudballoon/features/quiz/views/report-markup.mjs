// Draw the latest missed answers with their prepared evidence.

import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../shared/marked-words.mjs";
import {
	renderExplanationMark,
	renderQuestionField,
} from "./question-markup.mjs";

export const renderReportView = ({
	missed,
	formatWord,
	escape: formatHtmlText,
	render,
}) => {
	const markup = missed
		.map(({ question, picks, correct, timed, fieldReferences }) => {
			const renderFieldText = (path, value) =>
				"<span" +
				renderQuestionField({
					source: fieldReferences.get(path),
					formatHtmlText,
				}) +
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
					sources: links,
					webSearch: undefined,
					compact: false,
					word: formatWord,
					escape: formatHtmlText,
				}) +
				"</" +
				tag +
				">";
			const renderMissedPick = ({
				index,
				choice,
				path,
				statement,
				statementWord,
				hasStatement,
				statementLinks,
				differenceLinks,
			}) => {
				const choiceText = renderFieldText(`${path}.text`, choice.text);
				const choiceField = fieldReferences.get(`${path}.text`);
				const pick = statementWord
					? '<p class="missed-pick"' +
						renderLabelAttributes(
							statementWord,
							choiceField && {
								choice: { field: choiceField },
								statement: {
									field: fieldReferences.get(`${path}.statement.text`),
								},
							},
							formatHtmlText,
						) +
						">" +
						renderFilledMarkup(formatHtmlText(formatWord(statementWord)), {
							choice: choiceText,
							statement: renderFieldText(`${path}.statement.text`, statement),
						}) +
						"</p>"
					: `<p class="missed-pick">${choiceText}</p>`;
				const shownPick = hasStatement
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
			};
			const renderedPicks = picks.map(renderMissedPick).join("");
			const renderedCorrect = correct.map(
				({ choice, index, links, statementText, hasStatement }) => {
					const path = `choices[${index}]`;
					const name = renderFieldText(`${path}.text`, choice.text);
					if (!hasStatement) return `<li>${name}</li>`;
					const body =
						name +
						(!statementText
							? ""
							: "<p>" +
								renderFieldText(`${path}.statement.text`, statementText) +
								"</p>");
					return renderExplanation({
						index,
						kind: "statement",
						body,
						links,
						tag: "li",
					});
				},
			);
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
};

export const paintReportHeading = (end, heading) => {
	end.setAttribute("aria-labelledby", heading);
};

export const paintReport = (
	end,
	{ missed, rightCount, missedCount },
	writeWord,
) => {
	end.querySelector(".missed").innerHTML = missed;
	for (const element of end.querySelectorAll(".e-up")) {
		writeWord(element, "end.right", { count: rightCount });
	}
	writeWord(end.querySelector(".e-miss"), "end.review", { count: missedCount });
};
