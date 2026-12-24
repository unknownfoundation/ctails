// The cycle owns moves between zones, owed presses and the order in which turns close.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	PHASE_CHOOSE,
	PHASE_READY,
	PHASE_SHOWN,
	PHASE_JUDGED,
	PHASE_OWING,
	PHASE_REMOVE,
	PHASE_SUIT,
	ACTION_NEXT,
	ACTION_REMOVE,
	ACTION_PLAY,
	EVENT_DECK_EMPTIED,
} from "../../../consts/game-vocabulary.mjs";
import { isDeckSupplyDue } from "./deck/card-deck.mjs";
import {
	countDecksLeft,
	requireDeckSupply,
	dealRankedDeck,
} from "./deck/card-deck.mjs";
import { applyQuestionBinding } from "./questions/question-ledger.mjs";
import { formatHandZone, listSeatsFromStarter } from "./hands.mjs";

export function listCycleActions(table, rule, access) {
	const seat = table.turnSeat;
	const hand = table.zones[formatHandZone(seat)];
	switch (table.phase) {
		case PHASE_OWING:
			return [{ type: "draw", seat }];
		case PHASE_CHOOSE: {
			const playable = hand.filter((id) => rule.fits(table, id));
			return playable.length
				? playable.map((id) => ({ type: ACTION_PLAY, seat, id }))
				: [{ type: "draw", seat }];
		}
		case PHASE_READY:
			return rule.sources(table, access);
		case PHASE_JUDGED:
			return [
				{
					type: ACTION_NEXT,
					seat,
					...(!table.ladder && { id: table.question.id }),
				},
			];
		case PHASE_REMOVE:
			return hand.map((id) => ({ type: ACTION_REMOVE, seat, id }));
		case PHASE_SUIT:
			return table.rules.shared.deck.playSuits.map((suit) => ({
				type: "nameSuit",
				seat,
				suit,
			}));
		case STATE_QUESTION:
		case PHASE_SHOWN:
			return [];
		default:
			throw new Error(`Unknown resting phase ${table.phase}`);
	}
}

export function applyCycleOpening({ table, rule, play, prepared }) {
	table.owed = Object.fromEntries(table.seats.map(({ id }) => [id, []]));
	table.rebuilds = 0;
	table.cardQuestions = {};
	table.finishingRound = null;
	rule.deal(
		table,
		{ ...play, dealRankedDeck: () => dealRankedDeck(table, play, prepared) },
		prepared,
	);
	applyOpenedCycleTurn(table, rule, play);
}

export function applyCycleAction({ table, action, rule, play }) {
	const { seat, id } = action;
	switch (action.type) {
		case "draw":
			return drawOwedCard(table, rule, play);
		case ACTION_PLAY: {
			// a Collect card stays in the hand while it is asked: a right answer gives it up, a miss keeps it
			if (table.collect) {
				table.askedThisTurn = true;
				return play.applyQuestionOpening(id, [seat], {
					zone: formatHandZone(seat),
				});
			}
			const questionId = table.cardQuestions[id];
			play.applyCardMove({ id, from: formatHandZone(seat), to: "pile" });
			delete table.cardQuestions[id];
			table.askedThisTurn = true;
			if (table.lastCard) table.lastCard.pending = { id, dropsLeft: 0 };
			play.applyEvent("played", { seat, id });
			return play.applyQuestionOpening(id, [seat], {
				zone: "pile",
				questionId,
			});
		}
		case "verdict":
			return applyVerdict(table, action, rule);
		case ACTION_NEXT:
			return advanceCycle(table, rule, play);
		case "nameSuit":
		case ACTION_REMOVE:
			if (rule.applyAfterVerdictChoice(table, action, play))
				return applyClosedCycleTurn({ table, rule, play });
			return;
		default:
			throw new Error(`Unknown table action ${action.type}`);
	}
}

function applyDueSupply(table, rule, play) {
	if (!table.endReason && isDeckSupplyDue(table, rule))
		requireDeckSupply(table, rule, play);
}

function applyOpenedCycleTurn(table, rule, play) {
	table.takenThisTurn = 0;
	table.askedThisTurn = false;
	const resolveTurnPhase = () => {
		if (table.owed[table.turnSeat].length) {
			return PHASE_OWING;
		}
		if (table.collect) {
			return PHASE_READY;
		}
		return PHASE_CHOOSE;
	};
	table.phase = resolveTurnPhase();
	applyDueSupply(table, rule, play);
	if (!table.endReason) play.applyEvent("turnOpened", { seat: table.turnSeat });
}

function applyFinishers(table, rule, play) {
	if (table.results.at(-1)?.outcome !== VERDICT_RIGHT) return;
	const winners = rule.wins(table);
	if (!winners.length) return;
	let round = table.finishingRound;
	if (round) {
		for (const seat of winners)
			if (!round.reached.includes(seat)) round.reached.push(seat);
		round.toPlay = round.toPlay.filter((id) => !winners.includes(id));
		return;
	}
	const seats = table.seats.map(({ id }) => id);
	const order = listSeatsFromStarter(seats, table.starter);
	const toPlay = order
		.slice(order.indexOf(table.turnSeat) + 1)
		.filter((id) => !winners.includes(id));
	round = table.finishingRound = { reached: [...winners], toPlay };
	play.applyEvent("roundFinishing", structuredClone(round));
}

function applyClosedCycleTurn({ table, rule, play, next }) {
	table.completedTurns++;
	const seat = table.turnSeat;
	if (table.lastCard) table.lastCard.pending = null;
	applyFinishers(table, rule, play);
	const round = table.finishingRound;
	if (round) {
		round.toPlay = round.toPlay.filter((id) => id !== seat);
		next = round.toPlay[0];
		const kings = Object.values(table.owed).flat();
		for (const { id } of table.seats) table.owed[id] = [];
		if (!next) return play.applyGameEnd(rule.endReasons[0]);
		table.owed[next].push(...kings);
	}
	if (table.collect) applyDueSupply(table, rule, play);
	if (table.endReason) return;
	table.turnSeat = next ?? rule.nextSeat(table, seat);
	applyOpenedCycleTurn(table, rule, play);
}

function applyEmptyDeckEvent(table, play) {
	if (!table.zones.deck.length)
		play.applyEvent(EVENT_DECK_EMPTIED, { decksLeft: countDecksLeft(table) });
}

function drawOwedCard(table, rule, play) {
	const seat = table.turnSeat,
		owed = table.owed[seat];
	const debt = owed[0];
	const hand = table.zones[formatHandZone(seat)];
	const id = table.zones.deck.shift();
	hand.push(id);
	if (!table.collect) applyQuestionBinding(table, id, play.random);
	table.takenThisTurn++;
	play.applyEvent("drew", { seat, id, count: hand.length });
	applyEmptyDeckEvent(table, play);
	if (debt && --debt.count === 0) owed.shift();
	if (!owed.length && table.askedThisTurn)
		return applyClosedCycleTurn({ table, rule, play });
	table.phase = owed.length ? PHASE_OWING : PHASE_CHOOSE;
	applyDueSupply(table, rule, play);
}

function applyVerdict(table, action, rule) {
	const row = action.rows[0];
	rule.applyVerdict?.(table, row);
	table.phase = PHASE_JUDGED;
}

function advanceCycle(table, rule, play) {
	const row = table.results.at(-1);
	table.question = null;
	const { next, awaitsChoice } =
		rule.applyVerdictAcknowledgement?.(table, row, play) ?? {};
	if (awaitsChoice) return;
	if (table.owed[table.turnSeat].length) {
		table.phase = PHASE_OWING;
		return applyDueSupply(table, rule, play);
	}
	return applyClosedCycleTurn({ table, rule, play, next });
}
