import { JOKER_KIND_ID } from "../../../consts/deck-vocabulary.mjs";
import {
	ACTION_CONFIRM,
	ACTION_MARK,
	ACTION_NEXT,
	ACTION_PICK,
	ACTION_SHOW,
	ANSWER_MODE_ALOUD,
	GAME,
	VERDICT_LATE,
	VERDICT_WRONG,
} from "../../../consts/game-vocabulary.mjs";
import { listRightNames } from "../../../shared/list-right-names.mjs";
import { readJudgedResult } from "../engine/table-scene.mjs";
import { resolveVerdictWord } from "../engine/verdict-words.mjs";
import { buildBoardView } from "../views/board-view.mjs";

const buildQuestionPresentation = ({
	table,
	question,
	card,
	result,
	physical,
	actions,
	control,
}) => {
	const spoken = question.mode === ANSWER_MODE_ALOUD;
	const several = question.required > 1;
	const late = result?.outcome === VERDICT_LATE;
	const missLabel = resolveVerdictWord(VERDICT_WRONG, question.mode);
	const hasService = !card.stripHidden && Boolean(card.page.service.trim());
	const service = hasService ? card.page.service : null;
	const listPickedNames = () =>
		question.picks.map((id) => card.choiceLabels[id]);
	const nextLabel =
		question.placeId || table.game === GAME.flash ? "act.continue" : "act.next";
	const openingLabel = spoken ? "setup.aloud" : "common.choose";
	const resolveVerdictLabel = () => {
		if (late) {
			return resolveVerdictWord(VERDICT_LATE, question.mode);
		}
		if (result?.outcome === VERDICT_WRONG) {
			return missLabel;
		}
	};
	return {
		phase: `${card.id}:${table.phase}`,
		timed: table.answerLeftMs > 0,
		shownSuit: () => (physical ? (physical.suit ?? JOKER_KIND_ID) : card.suit),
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
					Number(first.outcome !== VERDICT_WRONG) -
					Number(second.outcome !== VERDICT_WRONG),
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
					text: card.choiceLabels[id],
					role: several ? "checkbox" : "radio",
					picked,
					picksFull: several && !action && !picked,
				};
			}),
		}),
		verdictLabel: resolveVerdictLabel(),
		right: () => listRightNames(card),
		recordedPicks: question.picks.length && !late ? listPickedNames : null,
		searchSubject: () => ({
			type: "answer",
			mode: question.mode,
			moment: result?.outcome ?? "unmarked",
			service: hasService ? service : "",
			situation: card.page.prompt.clue,
			ask: card.page.prompt.ask,
			answer: listRightNames(card),
			pick: spoken || late ? [] : listPickedNames(),
		}),
	};
};

const buildBoardPresentation = ({ table, actions, cards }) => {
	const question = table.question;
	const card = question && cards.get(question.id);
	const result = readJudgedResult(table);
	const physical = question?.placeId
		? table.cardPlaces[question.placeId]
		: null;
	const findControl = (type) => actions.find((action) => action.type === type);
	return {
		question,
		card,
		result,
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
};

export const buildTableBoardView = (inputs) => {
	return buildBoardView(inputs, buildBoardPresentation(inputs));
};
