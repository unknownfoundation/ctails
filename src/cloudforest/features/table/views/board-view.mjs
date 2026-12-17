// A view receives the engine's legal controls and the text/face of each dealt card.
import { VERDICT_WRONG } from "../../../engine/game-vocabulary.mjs";
import { GAME_FLASH } from "../../../engine/game-vocabulary.mjs";
import { ANSWERS_ALOUD } from "../../../engine/game-vocabulary.mjs";
import {
	readCardSuit,
	cardChoiceLabel,
	JOKER_KIND_ID,
} from "../../../engine/deck/deck-vocabulary.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { answerSourceRow } from "../../../shared/source-topic.mjs";
export function boardView({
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
}) {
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
		formatHtmlText(t.seats.find((s) => s.id === id).animals[0]) +
		'.svg" alt="">';
	function button(action, label, cls = "action-button", attrs = "") {
		const intent =
			typeof action === "string"
				? actions.find((a) => a.type === action)
				: action;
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
	const next = () => {
		const key =
			activeQuestion.placeId || t.game === GAME_FLASH
				? "act.continue"
				: "act.next";
		return button(
			"next",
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
	const answerText = (c) =>
		c.right
			.map((id) => formatHtmlText(choice(c, id)))
			.join(words("question.mark"));
	const activeQuestion = t.question,
		current = activeQuestion && card(activeQuestion.id);
	const result = activeQuestion?.judged ? t.results.at(-1) : null;
	const physical = activeQuestion?.placeId
		? t.cardPlaces[activeQuestion.placeId]
		: null;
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
	function picks(c) {
		const several = activeQuestion.required > 1;
		const options = activeQuestion.choices.map((id, i) => {
			const picked = activeQuestion.picks.includes(id);
			const action = actions.find((a) => a.type === "pick" && a.choice === id);
			const attrs =
				'role="' +
				(several ? "checkbox" : "radio") +
				'" aria-checked="' +
				picked +
				'" aria-labelledby="board-choice-' +
				i +
				'"';
			const state = picked ? ' data-state="picked"' : "";
			const reason =
				several && !action && !picked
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
				formatHtmlText(choice(c, id)) +
				reason +
				"</span></div></div>"
			);
		});
		const count = several
			? '<p class="pick-count" data-label="question.pickCount">' +
				words("question.pickCount", { n: activeQuestion.required }) +
				"</p>"
			: "";
		return (
			count +
			'<div class="choices' +
			(c.family === "name-to-job" ? " lines" : "") +
			'" role="group" aria-label="' +
			words("question.choices") +
			'">' +
			options.join("") +
			"</div>"
		);
	}
	// the window names the service above its question, unless the service is the answer; a different job from a card's caption
	const serviceNamedBeforeAnswer = (c) => !c.stripHidden;
	function renderRecordedChoices(c) {
		const said = activeQuestion.picks
			.map(
				(id) =>
					'<span class="recorded-choice">' +
					formatHtmlText(choice(c, id)) +
					"</span>",
			)
			.join(words("question.mark"));
		const spokenAnswer =
			word("verdict.said") +
			" " +
			activeQuestion.picks
				.map((id) => choice(c, id))
				.join(word("question.mark"));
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
		const c = current,
			spoken = activeQuestion.mode === ANSWERS_ALOUD;
		const missLabel = spoken ? "verdict.missed" : "verdict.wrong";
		const ask =
			'<h2 class="ask' +
			(c.page.prompt.clue ? "" : " is-stem") +
			'" id="question-heading" tabindex="-1">' +
			formatHtmlText(c.page.prompt.ask) +
			"</h2>";
		const clue = c.page.prompt.clue
			? '<p class="clue">' + formatHtmlText(c.page.prompt.clue) + "</p>"
			: "";
		const service = serviceNamedBeforeAnswer(c)
			? '<p class="named-service">' + formatHtmlText(c.page.service) + "</p>"
			: "";
		let body =
			ask +
			(service
				? '<div class="question-statement">' + service + clue + "</div>"
				: clue) +
			afterPrompt;
		if (activeQuestion.revealed) {
			body += options ?? "";
			const late = result?.outcome === "late";
			if (activeQuestion.picks.length && !late)
				body += renderRecordedChoices(c);
			const webSearch = renderWebSearch({
				subject: {
					type: "answer",
					mode: activeQuestion.mode,
					moment: result?.outcome ?? "unmarked",
					service: serviceNamedBeforeAnswer(c) ? c.page.service : "",
					situation: c.page.prompt.clue,
					ask: c.page.prompt.ask,
					answer: c.right.map((id) => choice(c, id)),
					pick:
						spoken || late
							? []
							: activeQuestion.picks.map((id) => choice(c, id)),
				},
				word,
				escape: formatHtmlText,
			});
			body +=
				beforeAnswer +
				'<p class="ans answer-line"><span data-label="verdict.answer">' +
				words("verdict.answer") +
				"</span> <b>" +
				(answer ?? answerText(c)) +
				"</b></p>" +
				(result
					? '<p class="question-verdict">' +
						stamp(
							result.outcome,
							late
								? "verdict.noAnswer"
								: result.outcome === VERDICT_WRONG
									? missLabel
									: undefined,
						) +
						"</p>"
					: "") +
				effect +
				'<div class="why">' +
				evidence(c, webSearch) +
				"</div>";
		} else {
			body +=
				options ??
				(spoken
					? '<p class="hint" data-label="hint.aloud">' +
						words("hint.aloud") +
						"</p>"
					: picks(c));
		}
		const markOrder = (action) => (action.outcome === VERDICT_WRONG ? 0 : 1);
		const marks = actions
			.filter((action) => action.type === "mark")
			.sort((first, second) => markOrder(first) - markOrder(second))
			.map((action) => {
				const missed = action.outcome === VERDICT_WRONG;
				return button(
					action,
					words(missed ? missLabel : "verdict." + action.outcome),
					missed ? "action-button quiet-button" : "action-button",
					'data-verdict-pick="' + formatHtmlText(action.outcome) + '"',
				);
			});
		const verdictPrompt =
			marks.length && controls === undefined
				? '<p class="hint" data-label="verdict.ask">' +
					words("verdict.ask") +
					"</p>"
				: "";
		return {
			card: c.id,
			hiddenFace,
			suit: hiddenFace
				? null
				: physical
					? (physical.suit ?? JOKER_KIND_ID)
					: readCardSuit(c),
			band: c.print,
			phase: c.id + ":" + t.phase,
			timed: !activeQuestion.revealed && t.answerLeftMs > 0,
			revealed: activeQuestion.revealed,
			header,
			body: body + instructions + verdictPrompt,
			actions:
				controls ??
				(activeQuestion.judged
					? next()
					: activeQuestion.revealed
						? marks.join("")
						: button(
								spoken ? "show" : "confirm",
								words(spoken ? "setup.aloud" : "common.choose"),
								spoken ? "action-button show-ans" : "action-button confirm",
								'data-label="' +
									(spoken ? "setup.aloud" : "common.choose") +
									'"',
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
