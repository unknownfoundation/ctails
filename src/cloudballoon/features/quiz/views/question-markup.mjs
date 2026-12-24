// Draw the card from prepared citations and the required pick count.
import { buildQuestionSource } from "../engine/evidence.mjs";
import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../shared/marked-words.mjs";

// A choice carries the role of the native control it stands for, so a reader of the screen hears one pick or two.
const RADIO_ROLE = "radio",
	CHECK_BOX_ROLE = "checkbox";

export function renderQuestionField({ question, path, formatHtmlText, field }) {
	const source = buildQuestionSource(question, path, field);
	return source ? ` data-field="${formatHtmlText(source)}"` : "";
}

export function renderQuestionView({
	question,
	order,
	required,
	formatWord,
	field,
	escape: formatHtmlText,
	renderFace,
	staticReading = false,
	render,
	staticLinks,
	links,
	reasons,
}) {
	const renderFieldReference = (path) =>
		renderQuestionField({ question, path, formatHtmlText, field });
	const renderFieldText = (path, value) =>
		"<span" +
		renderFieldReference(path) +
		">" +
		formatHtmlText(value) +
		"</span>";
	const positions = new Map(
		question.choices.map((choice, index) => [choice.id, index]),
	);
	const role = required > 1 ? CHECK_BOX_ROLE : RADIO_ROLE;
	function renderChoiceRow(id) {
		const index = positions.get(id);
		const choice = question.choices[index];
		const path = `choices[${index}]`;
		const sentence = question.choice_kind === "sentence";
		const statement = choice.statement?.text;
		let explanation;
		if (staticLinks?.has(index)) {
			explanation =
				'<div class="choice-explanation"' +
				renderExplanationMark(index, "statement", formatHtmlText) +
				">" +
				renderFactLines({
					question,
					index,
					formatWord,
					escape: formatHtmlText,
					field,
				}) +
				(!statement || statement === choice.text
					? ""
					: '<p class="choice-say"' +
						renderFieldReference(`${path}.statement.text`) +
						">" +
						formatHtmlText(statement) +
						"</p>") +
				render({
					...staticLinks.get(index),
					webSearch: undefined,
					compact: false,
					word: formatWord,
					escape: formatHtmlText,
				}) +
				"</div>";
		} else {
			if (reasons) {
				explanation = renderVerdictChoiceEvidence({
					question,
					index,
					formatWord,
					escape: formatHtmlText,
					links: links.get(index),
					reason: reasons[index],
				});
			} else {
				explanation = "";
			}
		}
		return (
			'<li role="none"><button type="button" class="choice' +
			(sentence ? " is-sentence" : "") +
			'" role="' +
			role +
			'" aria-checked="false" data-choice="' +
			formatHtmlText(id) +
			'" data-state="rest"' +
			(staticReading ? " disabled" : "") +
			">" +
			renderFace({
				text: renderFieldText(`${path}.text`, choice.text),
			}) +
			"</button>" +
			explanation +
			"</li>"
		);
	}
	return {
		stem: [
			question.situation && renderFieldText("situation", question.situation),
			question.ask && renderFieldText("ask", question.ask),
		]
			.filter(Boolean)
			.join(" "),
		choices: order.map(renderChoiceRow).join(""),
		groupRole: required > 1 ? "group" : "radiogroup",
		pickCount:
			required > 1
				? "<span" +
					renderLabelAttributes(
						"question.pickCount",
						{ n: required },
						formatHtmlText,
					) +
					">" +
					formatHtmlText(formatWord("question.pickCount", { n: required })) +
					"</span>"
				: "",
	};
}

// Each value of a choice that is a type of one service, with the name of its attribute before it, in the locale's order.
// It stands in the verdict, as the reason this type was or was not the one; before the answer a choice is its name alone.
export function renderFactLines({
	question,
	index,
	formatWord,
	escape: formatHtmlText,
	field,
}) {
	const path = `choices[${index}].facts[`;
	return question.choices[index].facts
		.map((fact, at) => {
			const buildFactPart = (name, factValue) => {
				const source = buildQuestionSource(
					question,
					`${path + at}].${name}`,
					field,
				);
				return {
					source,
					html:
						"<span" +
						(source ? ` data-field="${formatHtmlText(source)}"` : "") +
						">" +
						formatHtmlText(factValue) +
						"</span>",
				};
			};
			const label = buildFactPart("label", fact.label),
				value = buildFactPart("text", fact.text);
			const fill = label.source && {
				label: { field: label.source },
				value: { field: value.source },
			};
			return (
				'<p class="choice-fact"' +
				renderLabelAttributes("question.factLine", fill, formatHtmlText) +
				">" +
				renderFilledMarkup(formatHtmlText(formatWord("question.factLine")), {
					label: label.html,
					value: value.html,
				}) +
				"</p>"
			);
		})
		.join("");
}

export function renderExplanationMark(index, explanation, formatHtmlText) {
	const path = `choices[${index}].${explanation}`;
	return ` data-explanation="${formatHtmlText(path)}"`;
}

function renderVerdictChoiceEvidence({
	question,
	index,
	formatWord,
	escape: formatHtmlText,
	links,
	reason: { explanation, statement, isPresent },
}) {
	const facts = renderFactLines({
		question,
		index,
		formatWord,
		escape: formatHtmlText,
	});
	if (!isPresent) return "";
	const reason = statement
		? '<p class="choice-say"' +
			renderQuestionField({
				question,
				path: `choices[${index}].${explanation}.text`,
				formatHtmlText,
			}) +
			">" +
			formatHtmlText(statement) +
			"</p>"
		: "";
	return (
		'<div class="choice-explanation"' +
		renderExplanationMark(index, explanation, formatHtmlText) +
		">" +
		facts +
		reason +
		(links ? `<div class="choice-sources">${links}</div>` : "") +
		"</div>"
	);
}
