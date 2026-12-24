import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import {
	LAST_CARD_NUMBER,
	questionCardEffect,
} from "../engine/games/last-card-effect.mjs";
import { renderCollectBoard } from "../views/collect-board.mjs";
import { flashBoard } from "../views/flash-board.mjs";
import { renderLadderBoard } from "../views/ladder-board.mjs";
import { lastCardBoard } from "../views/last-card-board.mjs";

export function drawCollectBoard({
	t,
	activeQuestion,
	result,
	word,
	words,
	question,
	serviceName,
}) {
	if (!activeQuestion) return { state: t.phase, html: "" };
	const place = t.cardPlaces[activeQuestion.placeId];
	if (!place)
		throw new Error("Collect question has no card: " + activeQuestion.id);
	const difficulty = words("collect.difficulty." + place.type);
	const service =
		place.kind === JOKER_KIND_ID
			? word("card.joker")
			: place.service
				? serviceName(place.service)
				: word("collect.unmarked");
	if (!service)
		throw new Error(
			"Collect question card " +
				place.id +
				" has no service name: " +
				place.service,
		);
	return renderCollectBoard({
		state: result?.outcome ?? t.phase,
		difficulty,
		service,
		words,
		question,
	});
}

export function drawFlashBoard({
	t,
	activeQuestion,
	result,
	actions,
	card,
	areaNames,
	flashWorth,
	captions = true,
	...drawing
}) {
	const answered = new Set(t.asked);
	if (activeQuestion && !activeQuestion.judged)
		answered.delete(activeQuestion.slotId);
	const slots = t.zones.laid.map((id, index) => {
		const record = card(t.flash.questions[index]);
		if (!record) throw new Error("Flash: no reserved face for " + id);
		const area = areaNames[record.area];
		if (!area) throw new Error("Flash: missing area for " + id);
		return {
			id,
			record,
			area,
			spent: answered.has(id),
			worth: flashWorth(record),
			intent: actions.find(
				(action) => action.type === "choose" && action.id === id,
			),
		};
	});
	const state = result
		? result.outcome === "late"
			? "late"
			: "marked"
		: activeQuestion
			? t.phase
			: "pick";
	const effect = result
		? {
				count: result.delta > 0 ? "+" + result.delta : result.delta,
				magnitude: Math.abs(result.delta),
			}
		: null;
	return flashBoard({
		...drawing,
		slots,
		state,
		showQuestion: Boolean(activeQuestion),
		captions,
		effect,
	});
}

export function drawLadderBoard({ t, activeQuestion, result, question }) {
	const state = result
		? result.outcome === "late"
			? "late"
			: result.delta > 0
				? "up"
				: result.delta < 0
					? "down"
					: "stay"
		: t.phase;
	return renderLadderBoard({
		state,
		showQuestion: Boolean(activeQuestion),
		question,
	});
}

export function drawLastCardBoard({
	t,
	activeQuestion,
	result,
	words,
	question,
}) {
	if (!activeQuestion) return { state: t.phase, html: "" };
	const effects = [];
	if (result) {
		const pending = questionCardEffect(t, result.outcome);
		if (result.outcome === "late")
			effects.push({ key: "verdict.lateRule", className: "late-rule" });
		if (
			pending?.kind === "penalty" &&
			t.cardPlaces[activeQuestion.placeId].kind !== LAST_CARD_NUMBER
		)
			effects.push({
				key: "verdict.specialMiss",
				className: "effect",
				label: true,
			});
		if (pending && !["penalty", "king"].includes(pending.kind))
			effects.push({
				key: "card.effect." + pending.kind,
				className: "effect",
				values: { count: pending.count },
			});
	}
	const state =
		result?.outcome ??
		(activeQuestion.revealed
			? "shown"
			: activeQuestion.picks.length
				? "picked"
				: "played");
	return lastCardBoard({ state, effects, words, question });
}
