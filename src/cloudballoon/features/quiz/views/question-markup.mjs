// Draw the card from prepared citations and the required pick count.
import { questionSource } from "../../../engine/evidence.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";

// A choice carries the role of the native control it stands for, so a reader of the screen hears one pick or two.
const RADIO_ROLE = "radio",
	CHECK_BOX_ROLE = "checkbox";

export function questionField(question, path, formatHtmlText, field) {
	const source = questionSource(question, path, field);
	return source ? ' data-field="' + formatHtmlText(source) + '"' : "";
}

export function renderQuestionView({
	question,
	order,
	required,
	say,
	field,
	escape: formatHtmlText,
	renderFace,
	staticReading = false,
	render,
	staticLinks,
	links,
	reasons,
}) {
	const ref = (path) => questionField(question, path, formatHtmlText, field);
	const text = (path, value) =>
		"<span" + ref(path) + ">" + formatHtmlText(value) + "</span>";
	const positions = new Map(
		question.choices.map((choice, index) => [choice.id, index]),
	);
	const role = required > 1 ? CHECK_BOX_ROLE : RADIO_ROLE;
	function choiceRow(id) {
		const index = positions.get(id);
		const choice = question.choices[index];
		const path = "choices[" + index + "]";
		const sentence = question.choice_kind === "sentence";
		const statement = choice.statement?.text;
		const explanation = staticLinks?.has(index)
			? '<div class="choice-explanation"' +
				explanationMark(index, "statement", formatHtmlText) +
				">" +
				factLines({ question, index, say, escape: formatHtmlText, field }) +
				(!statement || statement === choice.text
					? ""
					: '<p class="choice-say"' +
						ref(path + ".statement.text") +
						">" +
						formatHtmlText(statement) +
						"</p>") +
				render({
					...staticLinks.get(index),
					webSearch: undefined,
					compact: false,
					word: say,
					escape: formatHtmlText,
				}) +
				"</div>"
			: reasons
				? verdictChoiceEvidence({
						question,
						index,
						say,
						escape: formatHtmlText,
						links: links.get(index),
						reason: reasons[index],
					})
				: "";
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
				text: text(path + ".text", choice.text),
			}) +
			"</button>" +
			explanation +
			"</li>"
		);
	}
	return {
		stem: [
			question.situation && text("situation", question.situation),
			question.ask && text("ask", question.ask),
		]
			.filter(Boolean)
			.join(" "),
		choices: order.map(choiceRow).join(""),
		groupRole: required > 1 ? "group" : "radiogroup",
		pickCount:
			required > 1
				? "<span" +
					labelAttributes(
						"question.pickCount",
						{ n: required },
						formatHtmlText,
					) +
					">" +
					formatHtmlText(say("question.pickCount", { n: required })) +
					"</span>"
				: "",
	};
}

// Each value of a choice that is a type of one service, with the name of its attribute before it, in the locale's order.
// It stands in the verdict, as the reason this type was or was not the one; before the answer a choice is its name alone.
export function factLines({
	question,
	index,
	say,
	escape: formatHtmlText,
	field,
}) {
	const path = "choices[" + index + "].facts[";
	return question.choices[index].facts
		.map((fact, at) => {
			const part = (name, value) => {
				const source = questionSource(question, path + at + "]." + name, field);
				return {
					source,
					html:
						"<span" +
						(source ? ' data-field="' + formatHtmlText(source) + '"' : "") +
						">" +
						formatHtmlText(value) +
						"</span>",
				};
			};
			const label = part("label", fact.label),
				value = part("text", fact.text);
			const fill = label.source && {
				label: { field: label.source },
				value: { field: value.source },
			};
			return (
				'<p class="choice-fact"' +
				labelAttributes("question.factLine", fill, formatHtmlText) +
				">" +
				fillMarkup(formatHtmlText(say("question.factLine")), {
					label: label.html,
					value: value.html,
				}) +
				"</p>"
			);
		})
		.join("");
}

export function explanationMark(index, explanation, formatHtmlText) {
	const path = "choices[" + index + "]." + explanation;
	return ' data-explanation="' + formatHtmlText(path) + '"';
}

function verdictChoiceEvidence({
	question,
	index,
	say,
	escape: formatHtmlText,
	links,
	reason: { explanation, statement, isPresent },
}) {
	const facts = factLines({ question, index, say, escape: formatHtmlText });
	if (!isPresent) return "";
	const reason = statement
		? '<p class="choice-say"' +
			questionField(
				question,
				"choices[" + index + "]." + explanation + ".text",
				formatHtmlText,
			) +
			">" +
			formatHtmlText(statement) +
			"</p>"
		: "";
	return (
		'<div class="choice-explanation"' +
		explanationMark(index, explanation, formatHtmlText) +
		">" +
		facts +
		reason +
		(links ? '<div class="choice-sources">' + links + "</div>" : "") +
		"</div>"
	);
}
