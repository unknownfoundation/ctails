import {
	ANSWERS_ALOUD,
	GAME,
	VERDICT_WRONG,
	VERDICT_LATE,
	ACTION_PICK,
	ACTION_MARK,
	ACTION_NEXT,
	ACTION_CONFIRM,
	ACTION_SHOW,
} from "../../../consts/game-vocabulary.mjs";
import {
	JOKER_KIND_ID,
	requireCardChoiceLabel,
	readCardSuit,
} from "../../../engine/deck/deck-vocabulary.mjs";
import { buildBoardView } from "../views/board-view.mjs";

export function buildTableBoardView(inputs) {
	return buildBoardView(inputs, buildBoardPresentation(inputs));
}

export function buildBoardPresentation({ table, actions, cards }) {
	const question = table.question;
	const card = question && cards.get(question.id);
	const result = question?.judged ? table.results.at(-1) : null;
	const physical = question?.placeId
		? table.cardPlaces[question.placeId]
		: null;
	const findControl = (type) => actions.find((action) => action.type === type);
	const readSeatAnimal = (id) =>
		table.seats.find((seat) => seat.id === id).animals[0];
	return {
		question,
		card,
		result,
		portrait: readSeatAnimal,
		control: findControl,
		readQuestion: () =>
			buildQuestionPresentation({
				table,
				question,
				card,
				result,
				physical,
				actions,
				control: findControl,
			}),
	};
}

function buildQuestionPresentation({
	table,
	question,
	card,
	result,
	physical,
	actions,
	control,
}) {
	const spoken = question.mode === ANSWERS_ALOUD;
	const several = question.required > 1;
	const late = result?.outcome === VERDICT_LATE;
	const missLabel = spoken ? "verdict.missed" : "verdict.wrong";
	const hasService = !card.stripHidden;
	const service = hasService ? card.page.service : null;
	const requireChoiceName = (id) => requireCardChoiceLabel(card, id);
	const listRightNames = () => card.right.map(requireChoiceName);
	const listPickedNames = () => question.picks.map(requireChoiceName);
	const calculateMarkOrder = (action) =>
		Number(action.outcome !== VERDICT_WRONG);
	const nextLabel =
		question.placeId || table.game === GAME.flash ? "act.continue" : "act.next";
	const openingLabel = spoken ? "setup.aloud" : "common.choose";
	const resolveVerdictLabel = () => {
		if (late) {
			return "verdict.noAnswer";
		}
		if (result?.outcome === VERDICT_WRONG) {
			return missLabel;
		}
	};
	return {
		phase: `${card.id}:${table.phase}`,
		timed: !question.revealed && table.answerLeftMs > 0,
		shownSuit: () =>
			physical ? (physical.suit ?? JOKER_KIND_ID) : readCardSuit(card),
		service,
		// The first two controls can be drawn even when the engine declines the intent.
		next: { action: control(ACTION_NEXT), label: nextLabel },
		opening: {
			action: control(spoken ? ACTION_SHOW : ACTION_CONFIRM),
			label: openingLabel,
			spoken,
		},
		marks: actions
			.filter((action) => action.type === ACTION_MARK)
			.sort(
				(first, second) =>
					calculateMarkOrder(first) - calculateMarkOrder(second),
			)
			.map((action) => ({
				action,
				label:
					action.outcome === VERDICT_WRONG
						? missLabel
						: `verdict.${action.outcome}`,
				missed: action.outcome === VERDICT_WRONG,
			})),
		choiceList: () => ({
			count: several ? question.required : null,
			longLines: card.family === "name-to-job",
			rows: question.choices.map((id) => {
				const picked = question.picks.includes(id);
				const action = actions.find(
					(candidateAction) =>
						candidateAction.type === ACTION_PICK &&
						candidateAction.choice === id,
				);
				return {
					action,
					text: requireChoiceName(id),
					role: several ? "checkbox" : "radio",
					picked,
					picksFull: several && !action && !picked,
				};
			}),
		}),
		verdictLabel: resolveVerdictLabel(),
		right: listRightNames,
		recordedPicks: question.picks.length && !late ? listPickedNames : null,
		searchSubject: () => ({
			type: "answer",
			mode: question.mode,
			moment: result?.outcome ?? "unmarked",
			service: hasService ? service : "",
			situation: card.page.prompt.clue,
			ask: card.page.prompt.ask,
			answer: listRightNames(),
			pick: spoken || late ? [] : listPickedNames(),
		}),
	};
}
