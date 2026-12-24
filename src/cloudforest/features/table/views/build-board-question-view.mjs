// Draw the question's prompt, choices, revealed answer and verdict from the presentation.
import {
	SHOW_ANSWER_CLASS,
	CONFIRM_ANSWER_CLASS,
	QUESTION_HEADING,
} from "../consts/table-markup.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";

export function buildBoardQuestionView({
	formatHtmlText,
	formatWord,
	renderWords,
	renderButton,
	renderNextButton,
	renderVerdictStamp,
	renderEvidence,
	presentation,
	current,
	activeQuestion,
	result,
}) {
	return function renderQuestion({
		effect = "",
		beforeAnswer = "",
		afterPrompt = "",
		instructions = "",
		controls,
		answer,
		choicesMarkup,
		header = "",
		hiddenFace,
	} = {}) {
		const model = presentation.readQuestion();
		const currentCard = current;
		let body =
			renderQuestionPrompt(currentCard, model, formatHtmlText) + afterPrompt;
		body += renderQuestionBody(
			{ model, choicesMarkup, beforeAnswer, answer, effect, currentCard },
			{
				activeQuestion,
				result,
				renderWords,
				renderButton,
				formatWord,
				formatHtmlText,
				renderVerdictStamp,
				renderEvidence,
			},
		);
		const marks = model.marks.map(({ action, label, missed }) =>
			renderButton({
				action,
				label: renderWords(label),
				className: missed ? "action-button quiet-button" : "action-button",
				attributes: `data-verdict-pick="${formatHtmlText(action.outcome)}"`,
			}),
		);
		const verdictPrompt =
			marks.length && controls === undefined
				? '<p class="hint" data-label="verdict.ask">' +
					renderWords("verdict.ask") +
					"</p>"
				: "";
		const renderQuestionControls = () => {
			if (activeQuestion.judged) {
				return renderNextButton(model.next);
			}
			if (activeQuestion.revealed) {
				return marks.join("");
			}
			return renderButton({
				action: model.opening.action,
				label: renderWords(model.opening.label),
				className: model.opening.spoken
					? `action-button ${SHOW_ANSWER_CLASS}`
					: `action-button ${CONFIRM_ANSWER_CLASS}`,
				attributes: `data-label="${model.opening.label}"`,
			});
		};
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
			actions: controls ?? renderQuestionControls(),
		};
	};
}

function renderQuestionPrompt(currentCard, model, formatHtmlText) {
	const ask =
		'<h2 class="ask' +
		(currentCard.page.prompt.clue ? "" : " is-stem") +
		'" id="' +
		QUESTION_HEADING +
		'" tabindex="-1">' +
		formatHtmlText(currentCard.page.prompt.ask) +
		"</h2>";
	const clue = currentCard.page.prompt.clue
		? `<p class="clue">${formatHtmlText(currentCard.page.prompt.clue)}</p>`
		: "";
	const service =
		model.service !== null
			? `<p class="named-service">${formatHtmlText(model.service)}</p>`
			: "";
	return (
		ask +
		(service ? `<div class="question-statement">${service}${clue}</div>` : clue)
	);
}

// The mark of a choice has the role of the control it stands for: a radio for a question of one answer, a check box for
// a question of two. With every pick made the choices not picked are disabled, so a third pick never replaces one.
function renderPicks(
	{ count, longLines, rows },
	{ renderWords, renderButton, formatHtmlText },
) {
	const choiceRows = rows.map(
		({ role, picked, action, picksFull, text }, i) => {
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
				renderButton({
					action,
					label: "",
					className: "choice-mark",
					attributes,
				}) +
				'<span class="choice-text" id="board-choice-' +
				i +
				'">' +
				formatHtmlText(text) +
				reason +
				"</span></div></div>"
			);
		},
	);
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
		choiceRows.join("") +
		"</div>"
	);
}

function renderRecordedChoices(
	recorded,
	{ renderWords, formatWord, formatHtmlText },
) {
	const said = recorded
		.map(
			(text) => `<span class="recorded-choice">${formatHtmlText(text)}</span>`,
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

function renderQuestionBody(
	{ model, choicesMarkup, beforeAnswer, answer, effect, currentCard },
	{
		activeQuestion,
		result,
		renderWords,
		renderButton,
		formatWord,
		formatHtmlText,
		renderVerdictStamp,
		renderEvidence,
	},
) {
	let answerBody = "";
	if (activeQuestion.revealed) {
		answerBody += choicesMarkup ?? "";
		if (model.recordedPicks)
			answerBody += renderRecordedChoices(model.recordedPicks(), {
				renderWords,
				formatWord,
				formatHtmlText,
			});
		const webSearch = renderWebSearch({
			subject: model.searchSubject(),
			word: formatWord,
			escape: formatHtmlText,
		});
		answerBody +=
			beforeAnswer +
			'<p class="answer answer-line"><span data-label="verdict.answer">' +
			renderWords("verdict.answer") +
			"</span> <b>" +
			(answer ??
				model.right().map(formatHtmlText).join(renderWords("question.mark"))) +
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
		answerBody +=
			choicesMarkup ??
			(model.opening.spoken
				? '<p class="hint" data-label="hint.aloud">' +
					renderWords("hint.aloud") +
					"</p>"
				: renderPicks(model.choiceList(), {
						renderWords,
						renderButton,
						formatHtmlText,
					}));
	}
	return answerBody;
}
