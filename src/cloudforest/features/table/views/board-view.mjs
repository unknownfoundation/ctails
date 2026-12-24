// A view receives the engine's legal controls and the text/face of each dealt card.
import { cardChoiceLabel } from "../../../engine/deck/deck-vocabulary.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { answerSourceRow } from "../../../shared/source-topic.mjs";
export function boardView(
	{
		table: t,
		actions,
		cards,
		names,
		word,
		knowsWord,
		escape: formatHtmlText,
		render,
		areaNames = {},
		flashWorth,
		captions,
		serviceName,
		detail = {},
	},
	presentation,
) {
	const words = (key, slots, count) => formatHtmlText(word(key, slots, count));
	const card = (id) => cards.get(id);
	const name = (id) => names[id];
	const icon = (id, cls) =>
		'<svg class="' +
		formatHtmlText(cls) +
		'" aria-hidden="true"><use href="#' +
		formatHtmlText(id) +
		'"></use></svg>';
	const portrait = (id) =>
		'<img src="../shared/animals/' +
		formatHtmlText(presentation.portrait(id)) +
		'.svg" alt="">';
	function button(action, label, cls = "action-button", attrs = "") {
		const intent =
			typeof action === "string" ? presentation.control(action) : action;
		const face = cls.split(" ").includes("action-button")
			? "<span>" + label + "</span>"
			: label;
		return (
			'<button type="button" class="' +
			formatHtmlText(cls) +
			'" ' +
			attrs +
			(intent
				? ' data-g-go="' +
					formatHtmlText(intent.type) +
					'" data-move="' +
					formatHtmlText(JSON.stringify(intent)) +
					'"'
				: ' disabled aria-disabled="true"') +
			">" +
			face +
			"</button>"
		);
	}
	const next = ({ action, label: key } = presentation.readQuestion().next) => {
		return button(
			action,
			words(key),
			"action-button",
			'data-label="' + key + '"',
		);
	};
	function sources(c, webSearch) {
		return answerSourceRow(c, {
			word,
			knowsWord,
			escape: formatHtmlText,
			render: renderSourceLinks,
			webSearch,
			large: true,
		});
	}
	function evidence(c, webSearch) {
		return (
			(c.page.explanation
				? '<p class="from">' + formatHtmlText(c.page.explanation) + "</p>"
				: "") + sources(c, webSearch)
		);
	}
	const choice = cardChoiceLabel;
	const { question: activeQuestion, card: current, result } = presentation;
	function stamp(outcome, label = "verdict." + outcome) {
		return (
			'<span class="verdict verdict-' +
			outcome +
			'" data-label="' +
			formatHtmlText(label) +
			'">' +
			words(label) +
			"</span>"
		);
	}
	// The mark of a choice has the role of the control it stands for: a radio for a question of one answer, a check box for
	// a question of two. With every pick made the choices not picked are disabled, so a third pick never replaces one.
	function picks({ count, longLines, rows }) {
		const options = rows.map(({ role, picked, action, picksFull, text }, i) => {
			const attrs =
				'role="' +
				role +
				'" aria-checked="' +
				picked +
				'" aria-labelledby="board-choice-' +
				i +
				'"';
			const state = picked ? ' data-state="picked"' : "";
			const reason = picksFull
				? '<span class="visually-hidden">, ' +
					words("question.picksFull") +
					"</span>"
				: "";
			return (
				'<div class="choice-item choice"' +
				state +
				'><div class="choice-face">' +
				button(action, "", "choice-mark", attrs) +
				'<span class="choice-text" id="board-choice-' +
				i +
				'">' +
				formatHtmlText(text) +
				reason +
				"</span></div></div>"
			);
		});
		const countLine = count
			? '<p class="pick-count" data-label="question.pickCount">' +
				words("question.pickCount", { n: count }) +
				"</p>"
			: "";
		return (
			countLine +
			'<div class="choices' +
			(longLines ? " lines" : "") +
			'" role="group" aria-label="' +
			words("question.choices") +
			'">' +
			options.join("") +
			"</div>"
		);
	}
	function renderRecordedChoices(recorded) {
		const said = recorded
			.map(
				(text) =>
					'<span class="recorded-choice">' + formatHtmlText(text) + "</span>",
			)
			.join(words("question.mark"));
		const spokenAnswer =
			word("verdict.said") + " " + recorded.join(word("question.mark"));
		return (
			'<p class="said" title="' +
			formatHtmlText(spokenAnswer) +
			'"><span data-label="verdict.said">' +
			words("verdict.said") +
			"</span> <b>" +
			said +
			"</b></p>"
		);
	}
	function question({
		effect = "",
		beforeAnswer = "",
		afterPrompt = "",
		instructions = "",
		controls,
		answer,
		options,
		header = "",
		hiddenFace,
	} = {}) {
		const model = presentation.readQuestion();
		const c = current;
		const ask =
			'<h2 class="ask' +
			(c.page.prompt.clue ? "" : " is-stem") +
			'" id="question-heading" tabindex="-1">' +
			formatHtmlText(c.page.prompt.ask) +
			"</h2>";
		const clue = c.page.prompt.clue
			? '<p class="clue">' + formatHtmlText(c.page.prompt.clue) + "</p>"
			: "";
		const service =
			model.service !== null
				? '<p class="named-service">' + formatHtmlText(model.service) + "</p>"
				: "";
		let body =
			ask +
			(service
				? '<div class="question-statement">' + service + clue + "</div>"
				: clue) +
			afterPrompt;
		if (activeQuestion.revealed) {
			body += options ?? "";
			if (model.recordedPicks)
				body += renderRecordedChoices(model.recordedPicks());
			const webSearch = renderWebSearch({
				subject: model.searchSubject(),
				word,
				escape: formatHtmlText,
			});
			body +=
				beforeAnswer +
				'<p class="ans answer-line"><span data-label="verdict.answer">' +
				words("verdict.answer") +
				"</span> <b>" +
				(answer ??
					model.right().map(formatHtmlText).join(words("question.mark"))) +
				"</b></p>" +
				(result
					? '<p class="question-verdict">' +
						stamp(result.outcome, model.verdictLabel) +
						"</p>"
					: "") +
				effect +
				'<div class="why">' +
				evidence(c, webSearch) +
				"</div>";
		} else {
			body +=
				options ??
				(model.opening.spoken
					? '<p class="hint" data-label="hint.aloud">' +
						words("hint.aloud") +
						"</p>"
					: picks(model.choiceList()));
		}
		const marks = model.marks.map(({ action, label, missed }) =>
			button(
				action,
				words(label),
				missed ? "action-button quiet-button" : "action-button",
				'data-verdict-pick="' + formatHtmlText(action.outcome) + '"',
			),
		);
		const verdictPrompt =
			marks.length && controls === undefined
				? '<p class="hint" data-label="verdict.ask">' +
					words("verdict.ask") +
					"</p>"
				: "";
		return {
			card: c.id,
			hiddenFace,
			suit: hiddenFace ? null : model.shownSuit(),
			band: c.print,
			phase: model.phase,
			timed: model.timed,
			revealed: activeQuestion.revealed,
			header,
			body: body + instructions + verdictPrompt,
			actions:
				controls ??
				(activeQuestion.judged
					? next(model.next)
					: activeQuestion.revealed
						? marks.join("")
						: button(
								model.opening.action,
								words(model.opening.label),
								model.opening.spoken
									? "action-button show-ans"
									: "action-button confirm",
								'data-label="' + model.opening.label + '"',
							)),
		};
	}
	return render({
		t,
		detail,
		areaNames,
		flashWorth,
		captions,
		activeQuestion,
		current,
		result,
		actions,
		escape: formatHtmlText,
		words,
		word,
		card,
		name,
		icon,
		portrait,
		button,
		next,
		stamp,
		question,
		choice,
		serviceName,
	});
}
