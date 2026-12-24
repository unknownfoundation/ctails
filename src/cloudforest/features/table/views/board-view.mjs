// A view receives the engine's legal controls and the text/face of each dealt card.
import { requireCardChoiceLabel } from "../../../engine/deck/deck-vocabulary.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { answerSourceRow } from "../../../shared/source-topic.mjs";
export function buildBoardView(
	{
		table: tablePosition,
		actions,
		cards,
		names,
		formatWord,
		hasWord,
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
	const renderWords = (key, slots, count) =>
		formatHtmlText(formatWord(key, slots, count));
	const findCard = (id) => cards.get(id);
	const readSeatName = (id) => names[id];
	const renderIcon = (id, className) =>
		'<svg class="' +
		formatHtmlText(className) +
		'" aria-hidden="true"><use href="#' +
		formatHtmlText(id) +
		'"></use></svg>';
	const renderPortrait = (id) =>
		'<img src="../shared/animals/' +
		formatHtmlText(presentation.portrait(id)) +
		'.svg" alt="">';
	function renderButton(
		action,
		label,
		className = "action-button",
		attributes = "",
	) {
		const intent =
			typeof action === "string" ? presentation.control(action) : action;
		const face = className.split(" ").includes("action-button")
			? "<span>" + label + "</span>"
			: label;
		return (
			'<button type="button" class="' +
			formatHtmlText(className) +
			'" ' +
			attributes +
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
	const renderNextButton = (
		{ action, label: key } = presentation.readQuestion().next,
	) => {
		return renderButton(
			action,
			renderWords(key),
			"action-button",
			'data-label="' + key + '"',
		);
	};
	function renderSources(cardRecord, webSearch) {
		return answerSourceRow(cardRecord, {
			formatWord,
			hasWord,
			escape: formatHtmlText,
			render: renderSourceLinks,
			webSearch,
			large: true,
		});
	}
	function renderEvidence(cardRecord, webSearch) {
		return (
			(cardRecord.page.explanation
				? '<p class="from">' +
					formatHtmlText(cardRecord.page.explanation) +
					"</p>"
				: "") + renderSources(cardRecord, webSearch)
		);
	}
	const choice = requireCardChoiceLabel;
	const { question: activeQuestion, card: current, result } = presentation;
	function renderVerdictStamp(outcome, label = "verdict." + outcome) {
		return (
			'<span class="verdict verdict-' +
			outcome +
			'" data-label="' +
			formatHtmlText(label) +
			'">' +
			renderWords(label) +
			"</span>"
		);
	}
	// The mark of a choice has the role of the control it stands for: a radio for a question of one answer, a check box for
	// a question of two. With every pick made the choices not picked are disabled, so a third pick never replaces one.
	function renderPicks({ count, longLines, rows }) {
		const options = rows.map(({ role, picked, action, picksFull, text }, i) => {
			const attributes =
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
					renderWords("question.picksFull") +
					"</span>"
				: "";
			return (
				'<div class="choice-item choice"' +
				state +
				'><div class="choice-face">' +
				renderButton(action, "", "choice-mark", attributes) +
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
				renderWords("question.pickCount", { n: count }) +
				"</p>"
			: "";
		return (
			countLine +
			'<div class="choices' +
			(longLines ? " lines" : "") +
			'" role="group" aria-label="' +
			renderWords("question.choices") +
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
			.join(renderWords("question.mark"));
		const spokenAnswer =
			formatWord("verdict.said") +
			" " +
			recorded.join(formatWord("question.mark"));
		return (
			'<p class="said" title="' +
			formatHtmlText(spokenAnswer) +
			'"><span data-label="verdict.said">' +
			renderWords("verdict.said") +
			"</span> <b>" +
			said +
			"</b></p>"
		);
	}
	function renderQuestion({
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
		const currentCard = current;
		const ask =
			'<h2 class="ask' +
			(currentCard.page.prompt.clue ? "" : " is-stem") +
			'" id="question-heading" tabindex="-1">' +
			formatHtmlText(currentCard.page.prompt.ask) +
			"</h2>";
		const clue = currentCard.page.prompt.clue
			? '<p class="clue">' +
				formatHtmlText(currentCard.page.prompt.clue) +
				"</p>"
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
				word: formatWord,
				escape: formatHtmlText,
			});
			body +=
				beforeAnswer +
				'<p class="ans answer-line"><span data-label="verdict.answer">' +
				renderWords("verdict.answer") +
				"</span> <b>" +
				(answer ??
					model
						.right()
						.map(formatHtmlText)
						.join(renderWords("question.mark"))) +
				"</b></p>" +
				(result
					? '<p class="question-verdict">' +
						renderVerdictStamp(result.outcome, model.verdictLabel) +
						"</p>"
					: "") +
				effect +
				'<div class="why">' +
				renderEvidence(currentCard, webSearch) +
				"</div>";
		} else {
			body +=
				options ??
				(model.opening.spoken
					? '<p class="hint" data-label="hint.aloud">' +
						renderWords("hint.aloud") +
						"</p>"
					: renderPicks(model.choiceList()));
		}
		const marks = model.marks.map(({ action, label, missed }) =>
			renderButton(
				action,
				renderWords(label),
				missed ? "action-button quiet-button" : "action-button",
				'data-verdict-pick="' + formatHtmlText(action.outcome) + '"',
			),
		);
		const verdictPrompt =
			marks.length && controls === undefined
				? '<p class="hint" data-label="verdict.ask">' +
					renderWords("verdict.ask") +
					"</p>"
				: "";
		return {
			card: currentCard.id,
			hiddenFace,
			suit: hiddenFace ? null : model.shownSuit(),
			band: currentCard.print,
			phase: model.phase,
			timed: model.timed,
			revealed: activeQuestion.revealed,
			header,
			body: body + instructions + verdictPrompt,
			actions:
				controls ??
				(activeQuestion.judged
					? renderNextButton(model.next)
					: activeQuestion.revealed
						? marks.join("")
						: renderButton(
								model.opening.action,
								renderWords(model.opening.label),
								model.opening.spoken
									? "action-button show-ans"
									: "action-button confirm",
								'data-label="' + model.opening.label + '"',
							)),
		};
	}
	return render({
		t: tablePosition,
		detail,
		areaNames,
		flashWorth,
		captions,
		activeQuestion,
		current,
		result,
		actions,
		escape: formatHtmlText,
		words: renderWords,
		formatWord,
		card: findCard,
		name: readSeatName,
		icon: renderIcon,
		portrait: renderPortrait,
		button: renderButton,
		next: renderNextButton,
		stamp: renderVerdictStamp,
		question: renderQuestion,
		choice,
		serviceName,
	});
}
