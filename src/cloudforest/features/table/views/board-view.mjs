// A view receives the engine's legal controls and the text/face of each dealt card.
import {
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../../consts/game-vocabulary.mjs";
import { BOARD_ACTION_ATTRIBUTE } from "../consts/table-markup.mjs";
import { requireCardChoiceLabel } from "../../../engine/deck/deck-vocabulary.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { renderSourceRow } from "../../../shared/source-topic.mjs";
import { buildBoardQuestionView } from "./build-board-question-view.mjs";

// The stylesheet names each verdict's class, so the classes are written whole where it can find them.
const VERDICT_STAMP_CLASSES = Object.freeze({
	[VERDICT_RIGHT]: "verdict-right",
	[VERDICT_WRONG]: "verdict-wrong",
	[VERDICT_LATE]: "verdict-late",
});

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
	function renderButton({
		action,
		label,
		className = "action-button",
		attributes = "",
	}) {
		const intent =
			typeof action === "string" ? presentation.control(action) : action;
		const face = className.split(" ").includes("action-button")
			? `<span>${label}</span>`
			: label;
		return (
			'<button type="button" class="' +
			formatHtmlText(className) +
			'" ' +
			attributes +
			(intent
				? " " +
					BOARD_ACTION_ATTRIBUTE +
					'="' +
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
		return renderButton({
			action,
			label: renderWords(key),
			className: "action-button",
			attributes: `data-label="${key}"`,
		});
	};
	function renderSources(cardRecord, webSearch) {
		return renderSourceRow(cardRecord, {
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
	function renderVerdictStamp(outcome, label = `verdict.${outcome}`) {
		if (!Object.hasOwn(VERDICT_STAMP_CLASSES, outcome))
			throw new Error(`No verdict stamp for the outcome ${outcome}`);
		return (
			'<span class="verdict ' +
			VERDICT_STAMP_CLASSES[outcome] +
			'" data-label="' +
			formatHtmlText(label) +
			'">' +
			renderWords(label) +
			"</span>"
		);
	}
	const renderQuestion = buildBoardQuestionView({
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
	});
	return render({
		tablePosition,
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
