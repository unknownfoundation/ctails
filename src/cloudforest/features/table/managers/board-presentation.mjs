import {
	ANSWERS_ALOUD,
	GAME,
	VERDICT_WRONG,
} from "../../../consts/game-vocabulary.mjs";
import {
	JOKER_KIND_ID,
	cardChoiceLabel,
	readCardSuit,
} from "../../../engine/deck/deck-vocabulary.mjs";
import { boardView } from "../views/board-view.mjs";

export function drawTableBoard(inputs) {
	return boardView(inputs, prepareBoardPresentation(inputs));
}

export function prepareBoardPresentation({ table, actions, cards }) {
	const question = table.question;
	const card = question && cards.get(question.id);
	const result = question?.judged ? table.results.at(-1) : null;
	const physical = question?.placeId
		? table.cardPlaces[question.placeId]
		: null;
	const control = (type) => actions.find((action) => action.type === type);
	const portrait = (id) =>
		table.seats.find((seat) => seat.id === id).animals[0];
	return {
		question,
		card,
		result,
		portrait,
		control,
		readQuestion: () =>
			prepareQuestion(
				table,
				question,
				card,
				result,
				physical,
				actions,
				control,
			),
	};
}

function prepareQuestion(
	table,
	question,
	card,
	result,
	physical,
	actions,
	control,
) {
	const spoken = question.mode === ANSWERS_ALOUD;
	const several = question.required > 1;
	const late = result?.outcome === "late";
	const missLabel = spoken ? "verdict.missed" : "verdict.wrong";
	const hasService = !card.stripHidden;
	const service = hasService ? card.page.service : null;
	const nameChoice = (id) => cardChoiceLabel(card, id);
	const right = () => card.right.map(nameChoice);
	const picked = () => question.picks.map(nameChoice);
	const markOrder = (action) => Number(action.outcome !== VERDICT_WRONG);
	const nextLabel =
		question.placeId || table.game === GAME.flash ? "act.continue" : "act.next";
	const openingLabel = spoken ? "setup.aloud" : "common.choose";
	return {
		phase: card.id + ":" + table.phase,
		timed: !question.revealed && table.answerLeftMs > 0,
		shownSuit: () =>
			physical ? (physical.suit ?? JOKER_KIND_ID) : readCardSuit(card),
		service,
		// The first two controls can be drawn even when the engine declines the intent.
		next: { action: control("next"), label: nextLabel },
		opening: {
			action: control(spoken ? "show" : "confirm"),
			label: openingLabel,
			spoken,
		},
		marks: actions
			.filter((action) => action.type === "mark")
			.sort((first, second) => markOrder(first) - markOrder(second))
			.map((action) => ({
				action,
				label:
					action.outcome === VERDICT_WRONG
						? missLabel
						: "verdict." + action.outcome,
				missed: action.outcome === VERDICT_WRONG,
			})),
		choiceList: () => ({
			count: several ? question.required : null,
			longLines: card.family === "name-to-job",
			rows: question.choices.map((id) => {
				const picked = question.picks.includes(id);
				const action = actions.find(
					(action) => action.type === "pick" && action.choice === id,
				);
				return {
					action,
					text: nameChoice(id),
					role: several ? "checkbox" : "radio",
					picked,
					picksFull: several && !action && !picked,
				};
			}),
		}),
		verdictLabel: late
			? "verdict.noAnswer"
			: result?.outcome === VERDICT_WRONG
				? missLabel
				: undefined,
		right,
		recordedPicks: question.picks.length && !late ? picked : null,
		searchSubject: () => ({
			type: "answer",
			mode: question.mode,
			moment: result?.outcome ?? "unmarked",
			service: hasService ? service : "",
			situation: card.page.prompt.clue,
			ask: card.page.prompt.ask,
			answer: right(),
			pick: spoken || late ? [] : picked(),
		}),
	};
}
