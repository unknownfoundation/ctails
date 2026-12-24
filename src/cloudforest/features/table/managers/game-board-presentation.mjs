import {
	VERDICT_LATE,
	ACTION_CHOOSE,
} from "../../../consts/game-vocabulary.mjs";
import {
	JOKER_KIND_ID,
	NUMBER_KIND,
} from "../../../engine/deck/deck-vocabulary.mjs";
import { resolveQuestionCardEffect } from "../engine/games/last-card-effect.mjs";
import { renderCollectBoard } from "../views/collect-board.mjs";
import { renderFlashBoard } from "../views/flash-board.mjs";
import { renderLadderBoard } from "../views/ladder-board.mjs";
import { renderLastCardBoard } from "../views/last-card-board.mjs";

export function buildCollectBoardPresentation({
	tablePosition,
	activeQuestion,
	result,
	formatWord,
	words,
	question,
	serviceName,
}) {
	if (!activeQuestion) return { state: tablePosition.phase, html: "" };
	const place = tablePosition.cardPlaces[activeQuestion.placeId];
	if (!place)
		throw new Error(`Collect question has no card: ${activeQuestion.id}`);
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
	if (!service)
		throw new Error(
			"Collect question card " +
				place.id +
				" has no service name: " +
				place.service,
		);
	return renderCollectBoard({
		state: result?.outcome ?? tablePosition.phase,
		difficulty,
		service,
		words,
		question,
	});
}

export function buildFlashBoardPresentation({
	tablePosition,
	activeQuestion,
	result,
	actions,
	card,
	areaNames,
	flashWorth,
	captions = true,
	...drawing
}) {
	const answered = new Set(tablePosition.asked);
	if (activeQuestion && !activeQuestion.judged)
		answered.delete(activeQuestion.slotId);
	const slots = tablePosition.zones.laid.map((id, index) => {
		const record = card(tablePosition.flash.questions[index]);
		if (!record) throw new Error(`Flash: no reserved face for ${id}`);
		const area = areaNames[record.area];
		if (!area) throw new Error(`Flash: missing area for ${id}`);
		return {
			id,
			record,
			area,
			spent: answered.has(id),
			worth: flashWorth(record),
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
				count: result.delta > 0 ? `+${result.delta}` : result.delta,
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
}

export function buildLadderBoardPresentation({
	tablePosition,
	activeQuestion,
	result,
	question,
}) {
	let state;
	if (result) {
		if (result.outcome === VERDICT_LATE) {
			state = VERDICT_LATE;
		} else {
			if (result.delta > 0) {
				state = "up";
			} else {
				if (result.delta < 0) {
					state = "down";
				} else {
					state = "stay";
				}
			}
		}
	} else {
		state = tablePosition.phase;
	}
	return renderLadderBoard({
		state,
		showQuestion: Boolean(activeQuestion),
		question,
	});
}

export function buildLastCardBoardPresentation({
	tablePosition,
	activeQuestion,
	result,
	words,
	question,
}) {
	if (!activeQuestion) return { state: tablePosition.phase, html: "" };
	const effects = [];
	if (result) {
		const pending = resolveQuestionCardEffect(tablePosition, result.outcome);
		if (result.outcome === VERDICT_LATE)
			effects.push({ key: "verdict.lateRule", className: "late-rule" });
		if (
			pending?.kind === "penalty" &&
			tablePosition.cardPlaces[activeQuestion.placeId].kind !== NUMBER_KIND
		)
			effects.push({
				key: "verdict.specialMiss",
				className: "effect",
				label: true,
			});
		if (pending && !["penalty", "king"].includes(pending.kind))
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
			return "picked";
		}
		return "played";
	};
	const state = result?.outcome ?? resolveQuestionMark();
	return renderLastCardBoard({ state, effects, words, question });
}
