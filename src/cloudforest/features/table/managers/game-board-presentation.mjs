import {
	JOKER_KIND_ID,
	KING_KIND,
	NUMBER_KIND,
} from "../../../consts/deck-vocabulary.mjs";
import {
	ACTION_CHOOSE,
	EFFECT_PENALTY,
	VERDICT_LATE,
	ZONE_LAID,
} from "../../../consts/game-vocabulary.mjs";
import { PICKED_CLASS } from "../consts/table-markup.mjs";
import { formatFlashDelta } from "../engine/games/flash-points.mjs";
import { resolveLadderMovement } from "../engine/games/ladder-movement.mjs";
import { resolveQuestionCardEffect } from "../engine/games/last-card-effect.mjs";
import { renderCollectBoard } from "../views/collect-board.mjs";
import { renderFlashBoard } from "../views/flash-board.mjs";
import { renderLadderBoard } from "../views/ladder-board.mjs";
import { renderLastCardBoard } from "../views/last-card-board.mjs";
import { formatCardCaption } from "./card-names.mjs";

export const buildCollectBoardPresentation = ({
	tablePosition,
	activeQuestion,
	result,
	formatWord,
	words,
	question,
	serviceName,
}) => {
	if (!activeQuestion) return { state: tablePosition.phase, html: "" };
	const place = tablePosition.cardPlaces[activeQuestion.placeId];
	const difficulty = words(`collect.difficulty.${place.type}`);
	let service;
	if (place.kind === JOKER_KIND_ID) {
		service = formatWord("card.joker");
	} else {
		if (place.service) {
			service = serviceName(place.service);
		} else {
			service = formatWord("collect.unmarked");
		}
	}
	return renderCollectBoard({
		state: result?.outcome ?? tablePosition.phase,
		difficulty,
		service,
		words,
		question,
	});
};

export const buildFlashBoardPresentation = ({
	tablePosition,
	activeQuestion,
	result,
	actions,
	card,
	areaNames,
	flashWorth,
	captions,
	formatWord,
	...drawing
}) => {
	const answered = new Set(tablePosition.asked);
	if (activeQuestion && !activeQuestion.judged)
		answered.delete(activeQuestion.slotId);
	const slots = tablePosition.zones[ZONE_LAID].map((id, index) => {
		const record = card(tablePosition.flash.questions[index]);
		const area = areaNames[record.area];
		const worth = flashWorth(record);
		const points = formatWord("score.points", { count: worth }, worth);
		return {
			id,
			record,
			name: formatCardCaption(
				points,
				captions && area.trim() ? area : "",
				formatWord,
			),
			spent: answered.has(id),
			intent: actions.find(
				(action) => action.type === ACTION_CHOOSE && action.id === id,
			),
		};
	});
	let state;
	if (result) {
		if (result.outcome === VERDICT_LATE) {
			state = VERDICT_LATE;
		} else {
			state = "marked";
		}
	} else {
		if (activeQuestion) {
			state = tablePosition.phase;
		} else {
			state = "pick";
		}
	}
	const effect = result
		? {
				count: formatFlashDelta(result.delta),
				magnitude: Math.abs(result.delta),
			}
		: null;
	return renderFlashBoard({
		...drawing,
		slots,
		state,
		showQuestion: Boolean(activeQuestion),
		captions,
		effect,
	});
};

export const buildLadderBoardPresentation = ({
	tablePosition,
	activeQuestion,
	result,
	question,
}) => {
	let state;
	if (result) {
		if (result.outcome === VERDICT_LATE) {
			state = VERDICT_LATE;
		} else {
			state = resolveLadderMovement(result.delta);
		}
	} else {
		state = tablePosition.phase;
	}
	return renderLadderBoard({
		state,
		showQuestion: Boolean(activeQuestion),
		question,
	});
};

export const buildLastCardBoardPresentation = ({
	tablePosition,
	activeQuestion,
	result,
	words,
	question,
}) => {
	if (!activeQuestion) return { state: tablePosition.phase, html: "" };
	const effects = [];
	if (result) {
		const pending = resolveQuestionCardEffect(tablePosition, result.outcome);
		if (result.outcome === VERDICT_LATE)
			effects.push({ key: "verdict.lateRule", className: "late-rule" });
		if (
			pending?.kind === EFFECT_PENALTY &&
			tablePosition.cardPlaces[activeQuestion.placeId].kind !== NUMBER_KIND
		)
			effects.push({
				key: "verdict.specialMiss",
				className: "effect",
				label: true,
			});
		if (pending && ![EFFECT_PENALTY, KING_KIND].includes(pending.kind))
			effects.push({
				key: `card.effect.${pending.kind}`,
				className: "effect",
				values: { count: pending.count },
			});
	}
	const resolveQuestionMark = () => {
		if (activeQuestion.revealed) {
			return "shown";
		}
		if (activeQuestion.picks.length) {
			return PICKED_CLASS;
		}
		return "played";
	};
	const state = result?.outcome ?? resolveQuestionMark();
	return renderLastCardBoard({ state, effects, words, question });
};
