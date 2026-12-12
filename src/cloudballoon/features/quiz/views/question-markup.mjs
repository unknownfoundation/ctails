// Draw the card from prepared citations and the required pick count.
import { questionSource } from "../../../engine/evidence.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";

// A choice carries the role of the native control it stands for, so a reader of the screen hears one pick or two.
const RADIO_ROLE = "radio",
	CHECK_BOX_ROLE = "checkbox";

export function questionField(question, path, escapeHtml, field) {
	const source = questionSource(question, path, field);
	return source ? ' data-field="' + escapeHtml(source) + '"' : "";
}

export function renderQuestionView({
	question,
	order,
	required,
	say,
	field,
	escape: escapeHtml,
	renderFace,
	staticReading = false,
	render,
	staticLinks,
	links,
	reasons,
}) {
	const ref = (path) => questionField(question, path, escapeHtml, field);
	const text = (path, value) =>
		"<span" + ref(path) + ">" + escapeHtml(value) + "</span>";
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
				explanationMark(index, "statement", escapeHtml) +
				">" +
				factLines({ question, index, say, escape: escapeHtml, field }) +
				(!statement || statement === choice.text
					? ""
					: '<p class="choice-say"' +
						ref(path + ".statement.text") +
						">" +
						escapeHtml(statement) +
						"</p>") +
				render({
					...staticLinks.get(index),
					webSearch: undefined,
					compact: false,
					word: say,
					escape: escapeHtml,
				}) +
				"</div>"
			: reasons
				? verdictChoiceEvidence({
						question,
						index,
						say,
						escape: escapeHtml,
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
			escapeHtml(id) +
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
					labelAttributes("question.pickCount", { n: required }, escapeHtml) +
					">" +
					escapeHtml(say("question.pickCount", { n: required })) +
					"</span>"
				: "",
	};
}

// Each value of a choice that is a type of one service, with the name of its attribute before it, in the locale's order.
// It stands in the verdict, as the reason this type was or was not the one; before the answer a choice is its name alone.
export function factLines({ question, index, say, escape: escapeHtml, field }) {
	const path = "choices[" + index + "].facts[";
	return question.choices[index].facts
		.map((fact, at) => {
			const part = (name, value) => {
				const source = questionSource(question, path + at + "]." + name, field);
				return {
					source,
					html:
						"<span" +
						(source ? ' data-field="' + escapeHtml(source) + '"' : "") +
						">" +
						escapeHtml(value) +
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
				labelAttributes("question.factLine", fill, escapeHtml) +
				">" +
				fillMarkup(escapeHtml(say("question.factLine")), {
					label: label.html,
					value: value.html,
				}) +
				"</p>"
			);
		})
		.join("");
}

export function explanationMark(index, explanation, escapeHtml) {
	const path = "choices[" + index + "]." + explanation;
	return ' data-explanation="' + escapeHtml(path) + '"';
}

function verdictChoiceEvidence({
	question,
	index,
	say,
	escape: escapeHtml,
	links,
	reason: { explanation, statement, isPresent },
}) {
	const facts = factLines({ question, index, say, escape: escapeHtml });
	if (!isPresent) return "";
	const reason = statement
		? '<p class="choice-say"' +
			questionField(
				question,
				"choices[" + index + "]." + explanation + ".text",
				escapeHtml,
			) +
			">" +
			escapeHtml(statement) +
			"</p>"
		: "";
	return (
		'<div class="choice-explanation"' +
		explanationMark(index, explanation, escapeHtml) +
		">" +
		facts +
		reason +
		(links ? '<div class="choice-sources">' + links + "</div>" : "") +
		"</div>"
	);
}
