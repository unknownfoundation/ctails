// Formats checked question records for both the static reading and the current sitting.
import { selectCorrectChoices } from "../../engine/answer-choices.mjs";
import {
	questionSource,
	prepareVerdictReason,
	prepareAnswerLinks,
	prepareVerdictAnswerLinks,
} from "../../managers/session/evidence.mjs";
import { renderWebSearch } from "../../../shared/views/sources/web-search-link.mjs";
import { fillMarkup, labelAttributes } from "../marked-words.mjs";

// A choice carries the role of the native control it stands for, so a reader of the screen hears one pick or two.
const RADIO_ROLE = "radio",
	CHECK_BOX_ROLE = "checkbox";

export function questionField(question, path, escapeHtml, field) {
	const source = questionSource(question, path, field);
	return source ? ' data-field="' + escapeHtml(source) + '"' : "";
}

export function questionView({
	question,
	order,
	services,
	say,
	field,
	escape: escapeHtml,
	renderFace,
	staticReading = false,
	render,
	verdict = null,
}) {
	const ref = (path) => questionField(question, path, escapeHtml, field);
	const text = (path, value) =>
		"<span" + ref(path) + ">" + escapeHtml(value) + "</span>";
	const required = selectCorrectChoices(question).length;
	const positions = new Map(
		question.choices.map((choice, index) => [choice.id, index]),
	);
	const role = required > 1 ? CHECK_BOX_ROLE : RADIO_ROLE;
	const sources =
		verdict === null
			? null
			: verdictAnswerLinks({
					question,
					order,
					verdict,
					services,
					word: say,
					render,
					escape: escapeHtml,
				});
	function choiceRow(id) {
		const index = positions.get(id);
		const choice = question.choices[index];
		const path = "choices[" + index + "]";
		const sentence = question.choice_kind === "sentence";
		const statement = choice.statement?.text;
		const explanation =
			staticReading && (statement || choice.facts.length)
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
					answerLinks({
						question,
						index,
						services,
						word: say,
						render,
						escape: escapeHtml,
					}) +
					"</div>"
				: sources
					? verdictChoiceEvidence({
							question,
							index,
							say,
							escape: escapeHtml,
							links: sources.get(index),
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

// The family renderer draws only the citations selected by the evidence owner.
export function answerLinks({
	word,
	render,
	escape: escapeHtml,
	webSearch,
	...input
}) {
	return render({
		...prepareAnswerLinks(input),
		webSearch,
		compact: Boolean(webSearch),
		word,
		escape: escapeHtml,
	});
}

export function verdictAnswerLinks({
	word,
	render,
	escape: escapeHtml,
	...input
}) {
	return new Map(
		prepareVerdictAnswerLinks(input).map(([index, { subject, ...sources }]) => {
			const webSearch = subject
				? renderWebSearch({ subject, word, escape: escapeHtml })
				: undefined;
			return [
				index,
				render({
					...sources,
					webSearch,
					compact: Boolean(webSearch) && !sources.namedCards,
					word,
					escape: escapeHtml,
				}),
			];
		}),
	);
}

function verdictChoiceEvidence({
	question,
	index,
	say,
	escape: escapeHtml,
	links,
}) {
	const facts = factLines({ question, index, say, escape: escapeHtml });
	const { explanation, statement, isPresent } = prepareVerdictReason(
		question,
		index,
	);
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
