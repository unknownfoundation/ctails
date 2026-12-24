// Draw the card from prepared citations and the required pick count.

import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../shared/marked-words.mjs";

// A choice carries the role of the native control it stands for, so a reader of the screen hears one pick or two.
const RADIO_ROLE = "radio",
	CHECK_BOX_ROLE = "checkbox";

// Each value of a choice that is a type of one service, with the name of its attribute before it, in the locale's order.
// It stands in the verdict, as the reason this type was or was not the one; before the answer a choice is its name alone.
const renderFactLines = ({
	question,
	index,
	fieldReferences,
	formatWord,
	escape: formatHtmlText,
}) => {
	const path = `choices[${index}].facts[`;
	return question.choices[index].facts
		.map((fact, at) => {
			const renderFactPart = (source, factValue) =>
				"<span" +
				(source ? ` data-field="${formatHtmlText(source)}"` : "") +
				">" +
				formatHtmlText(factValue) +
				"</span>";
			const labelSource = fieldReferences.get(`${path + at}].label`);
			const textSource = fieldReferences.get(`${path + at}].text`);
			const fill = labelSource && {
				label: { field: labelSource },
				value: { field: textSource },
			};
			return (
				'<p class="choice-fact"' +
				renderLabelAttributes("question.factLine", fill, formatHtmlText) +
				">" +
				renderFilledMarkup(formatHtmlText(formatWord("question.factLine")), {
					label: renderFactPart(labelSource, fact.label),
					value: renderFactPart(textSource, fact.text),
				}) +
				"</p>"
			);
		})
		.join("");
};

export const renderQuestionField = ({ source, formatHtmlText }) => {
	return source ? ` data-field="${formatHtmlText(source)}"` : "";
};

export const renderExplanationMark = (index, explanation, formatHtmlText) => {
	const path = `choices[${index}].${explanation}`;
	return ` data-explanation="${formatHtmlText(path)}"`;
};

const renderVerdictChoiceEvidence = ({
	question,
	index,
	fieldReferences,
	formatWord,
	escape: formatHtmlText,
	links,
	reason: { explanation, statement, isPresent },
}) => {
	const facts = renderFactLines({
		question,
		index,
		fieldReferences,
		formatWord,
		escape: formatHtmlText,
	});
	if (!isPresent) return "";
	const reason = statement
		? '<p class="choice-say"' +
			renderQuestionField({
				source: fieldReferences.get(`choices[${index}].${explanation}.text`),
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
};

export const renderQuestionView = ({
	question,
	order,
	pickCount,
	staticStatements,
	fieldReferences,
	formatWord,
	escape: formatHtmlText,
	renderFace,
	staticReading,
	render,
	staticLinks,
	links,
	reasons,
}) => {
	const renderFieldReference = (path) =>
		renderQuestionField({ source: fieldReferences.get(path), formatHtmlText });
	const renderFieldText = (path, value) =>
		"<span" +
		renderFieldReference(path) +
		">" +
		formatHtmlText(value) +
		"</span>";
	const positions = new Map(
		question.choices.map((choice, index) => [choice.id, index]),
	);
	const role = pickCount ? CHECK_BOX_ROLE : RADIO_ROLE;
	const renderChoiceRow = (id) => {
		const index = positions.get(id);
		const choice = question.choices[index];
		const path = `choices[${index}]`;
		const sentence = question.choice_kind === "sentence";
		const statement = staticStatements?.get(index);
		let explanation;
		if (staticLinks?.has(index)) {
			explanation =
				'<div class="choice-explanation"' +
				renderExplanationMark(index, "statement", formatHtmlText) +
				">" +
				renderFactLines({
					question,
					index,
					fieldReferences,
					formatWord,
					escape: formatHtmlText,
				}) +
				(!statement
					? ""
					: '<p class="choice-say"' +
						renderFieldReference(`${path}.statement.text`) +
						">" +
						formatHtmlText(statement) +
						"</p>") +
				render({
					sources: staticLinks.get(index),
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
					fieldReferences,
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
	};
	return {
		stem: [
			question.situation && renderFieldText("situation", question.situation),
			question.ask && renderFieldText("ask", question.ask),
		]
			.filter(Boolean)
			.join(" "),
		choices: order.map(renderChoiceRow).join(""),
		groupRole: pickCount ? "group" : "radiogroup",
		pickCount: pickCount
			? "<span" +
				renderLabelAttributes(
					pickCount.word,
					{ n: pickCount.count },
					formatHtmlText,
				) +
				">" +
				formatHtmlText(formatWord(pickCount.word, { n: pickCount.count })) +
				"</span>"
			: "",
	};
};
