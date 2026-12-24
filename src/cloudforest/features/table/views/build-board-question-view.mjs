// Draw the question's prompt, choices, revealed answer and verdict from the presentation.
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import { buildWebSearchLink } from "../../../../shared/sources/web-search.mjs";
import {
	CONFIRM_ANSWER_CLASS,
	QUESTION_HEADING,
	SHOW_ANSWER_CLASS,
} from "../consts/table-markup.mjs";

const renderQuestionPrompt = (currentCard, model, formatHtmlText) => {
	const prompt = currentCard.page.prompt;
	const hasAsk = Boolean(prompt.ask.trim());
	const hasClue = hasAsk && Boolean(prompt.clue?.trim());
	const ask =
		'<h2 class="ask' +
		(hasClue ? "" : " is-stem") +
		'" id="' +
		QUESTION_HEADING +
		'" tabindex="-1">' +
		formatHtmlText(hasAsk ? prompt.ask : prompt.clue) +
		"</h2>";
	const clue = hasClue
		? `<p class="clue">${formatHtmlText(prompt.clue)}</p>`
		: "";
	const service =
		model.service !== null
			? `<p class="named-service">${formatHtmlText(model.service)}</p>`
			: "";
	return (
		ask +
		(service ? `<div class="question-statement">${service}${clue}</div>` : clue)
	);
};

// The mark of a choice has the role of the control it stands for: a radio for a question of one answer, a check box for
// a question of two. With every pick made the choices not picked are disabled, so a third pick never replaces one.
const renderPicks = (
	{ count, longLines, rows },
	{ renderWords, renderButton, formatHtmlText },
) => {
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
};

const renderRecordedChoices = (
	recorded,
	{ renderWords, formatWord, formatHtmlText },
) => {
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
};

const renderQuestionBody = (
	{ model, effect, currentCard },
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
) => {
	let answerBody = "";
	if (activeQuestion.revealed) {
		if (model.recordedPicks)
			answerBody += renderRecordedChoices(model.recordedPicks(), {
				renderWords,
				formatWord,
				formatHtmlText,
			});
		const subject = model.searchSubject();
		const webSearch = renderWebSearch({
			link: buildWebSearchLink(subject, subject, formatWord),
			escape: formatHtmlText,
		});
		answerBody +=
			'<p class="answer answer-line"><span data-label="verdict.answer">' +
			renderWords("verdict.answer") +
			"</span> <b>" +
			model.right().map(formatHtmlText).join(renderWords("question.mark")) +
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
		answerBody += model.opening.spoken
			? '<p class="hint" data-label="hint.aloud">' +
				renderWords("hint.aloud") +
				"</p>"
			: renderPicks(model.choiceList(), {
					renderWords,
					renderButton,
					formatHtmlText,
				});
	}
	return answerBody;
};

export const buildBoardQuestionView = ({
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
}) => {
	const renderQuestion = ({ effect = "", header = "" } = {}) => {
		const model = presentation.readQuestion();
		const currentCard = current;
		let body = renderQuestionPrompt(currentCard, model, formatHtmlText);
		body += renderQuestionBody(
			{ model, effect, currentCard },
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
		const verdictPrompt = marks.length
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
			suit: model.shownSuit(),
			band: currentCard.print,
			phase: model.phase,
			timed: model.timed,
			revealed: activeQuestion.revealed,
			header,
			body: body + verdictPrompt,
			actions: renderQuestionControls(),
		};
	};
	return renderQuestion;
};
