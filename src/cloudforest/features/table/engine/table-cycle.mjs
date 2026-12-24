// The cycle owns moves between zones, owed presses and the order in which turns close.
import {
	ACTION_DRAW,
	ACTION_NAME_SUIT,
	ACTION_NEXT,
	ACTION_PLAY,
	ACTION_REMOVE,
	ACTION_VERDICT,
	EVENT_DREW,
	EVENT_PLAYED,
	EVENT_ROUND_FINISHING,
	EVENT_TURN_OPENED,
	PHASE_CHOOSE,
	PHASE_JUDGED,
	PHASE_OWING,
	PHASE_READY,
	PHASE_REMOVE,
	PHASE_SHOWN,
	PHASE_SUIT,
	STATE_QUESTION,
	VERDICT_RIGHT,
	ZONE_DECK,
	ZONE_PILE,
} from "../../../consts/game-vocabulary.mjs";
import {
	applyDeckSupply,
	applyEmptyDeckEvent,
	dealRankedDeck,
	isDeckSupplyDue,
} from "./deck/card-deck.mjs";
import { formatHandZone, listFinishingOrder } from "./hands.mjs";
import { applyQuestionBinding } from "./questions/question-ledger.mjs";

const applyDueSupply = (tablePosition, rule, play) => {
	if (!tablePosition.endReason && isDeckSupplyDue(tablePosition, rule))
		applyDeckSupply(tablePosition, rule, play);
};

const applyOpenedCycleTurn = (tablePosition, rule, play) => {
	const lastCard = tablePosition.lastCard;
	if (lastCard) {
		const seat = tablePosition.turnSeat;
		if (!tablePosition.finishingRound && seat === tablePosition.starter)
			lastCard.playedSeats = [];
		if (!lastCard.playedSeats.includes(seat)) lastCard.playedSeats.push(seat);
	}
	tablePosition.takenThisTurn = 0;
	tablePosition.askedThisTurn = false;
	const resolveTurnPhase = () => {
		if (tablePosition.owed[tablePosition.turnSeat].length) {
			return PHASE_OWING;
		}
		if (tablePosition.collect) {
			return PHASE_READY;
		}
		return PHASE_CHOOSE;
	};
	tablePosition.phase = resolveTurnPhase();
	applyDueSupply(tablePosition, rule, play);
	if (!tablePosition.endReason)
		play.applyEvent(EVENT_TURN_OPENED, { seat: tablePosition.turnSeat });
};

const applyFinishers = (tablePosition, rule, play) => {
	if (tablePosition.results.at(-1)?.outcome !== VERDICT_RIGHT) return;
	const winners = rule.wins(tablePosition);
	if (!winners.length) return;
	let round = tablePosition.finishingRound;
	if (round) {
		for (const seat of winners)
			if (!round.reached.includes(seat)) round.reached.push(seat);
		round.toPlay = round.toPlay.filter((id) => !winners.includes(id));
		return;
	}
	const lastCard = tablePosition.lastCard;
	const order = listFinishingOrder(tablePosition);
	const toPlay = order
		.slice(order.indexOf(tablePosition.turnSeat) + 1)
		.filter(
			(id) => !(winners.includes(id) || lastCard?.playedSeats.includes(id)),
		);
	round = tablePosition.finishingRound = { reached: [...winners], toPlay };
	play.applyEvent(EVENT_ROUND_FINISHING, structuredClone(round));
};

const applyClosedCycleTurn = ({ tablePosition, rule, play, next }) => {
	tablePosition.completedTurns++;
	const seat = tablePosition.turnSeat;
	if (tablePosition.lastCard) tablePosition.lastCard.pending = null;
	applyFinishers(tablePosition, rule, play);
	const round = tablePosition.finishingRound;
	if (round) {
		if (next !== seat) round.toPlay = round.toPlay.filter((id) => id !== seat);
		next = round.toPlay[0];
		const kings = Object.values(tablePosition.owed).flat();
		for (const { id } of tablePosition.seats) tablePosition.owed[id] = [];
		if (!next) return play.applyGameEnd(rule.endReasons[0]);
		tablePosition.owed[next].push(...kings);
	}
	if (tablePosition.collect) applyDueSupply(tablePosition, rule, play);
	if (tablePosition.endReason) return;
	tablePosition.turnSeat = next ?? rule.nextSeat(tablePosition, seat);
	applyOpenedCycleTurn(tablePosition, rule, play);
};

const drawOwedCard = (tablePosition, rule, play) => {
	const seat = tablePosition.turnSeat,
		owed = tablePosition.owed[seat];
	const debt = owed[0];
	const hand = tablePosition.zones[formatHandZone(seat)];
	const id = tablePosition.zones[ZONE_DECK].shift();
	hand.push(id);
	if (!tablePosition.collect)
		applyQuestionBinding(tablePosition, id, play.random);
	tablePosition.takenThisTurn++;
	play.applyEvent(EVENT_DREW, { seat, id, count: hand.length });
	applyEmptyDeckEvent(tablePosition, play);
	if (debt && --debt.count === 0) owed.shift();
	if (!owed.length && tablePosition.askedThisTurn)
		return applyClosedCycleTurn({ tablePosition, rule, play });
	tablePosition.phase = owed.length ? PHASE_OWING : PHASE_CHOOSE;
	applyDueSupply(tablePosition, rule, play);
};

const applyVerdict = (tablePosition, action, rule) => {
	const row = action.rows[0];
	rule.applyVerdict?.(tablePosition, row);
	tablePosition.phase = PHASE_JUDGED;
};

const advanceCycle = (tablePosition, rule, play) => {
	const row = tablePosition.results.at(-1);
	tablePosition.question = null;
	const { next, awaitsChoice } =
		rule.applyVerdictAcknowledgement?.(tablePosition, row, play) ?? {};
	if (awaitsChoice) return;
	if (tablePosition.owed[tablePosition.turnSeat].length) {
		tablePosition.phase = PHASE_OWING;
		return applyDueSupply(tablePosition, rule, play);
	}
	return applyClosedCycleTurn({ tablePosition, rule, play, next });
};

export const listCycleActions = (tablePosition, rule, access) => {
	const seat = tablePosition.turnSeat;
	const hand = tablePosition.zones[formatHandZone(seat)];
	switch (tablePosition.phase) {
		case PHASE_OWING:
			return [{ type: ACTION_DRAW, seat }];
		case PHASE_CHOOSE: {
			const playable = hand.filter((id) => rule.fits(tablePosition, id));
			return playable.length
				? playable.map((id) => ({ type: ACTION_PLAY, seat, id }))
				: [{ type: ACTION_DRAW, seat }];
		}
		case PHASE_READY:
			return rule.sources(tablePosition, access);
		case PHASE_JUDGED:
			return [
				{
					type: ACTION_NEXT,
					seat,
					...(!tablePosition.ladder && { id: tablePosition.question.id }),
				},
			];
		case PHASE_REMOVE:
			return hand.map((id) => ({ type: ACTION_REMOVE, seat, id }));
		case PHASE_SUIT:
			return tablePosition.rules.shared.deck.playSuits.map((suit) => ({
				type: ACTION_NAME_SUIT,
				seat,
				suit,
			}));
		case STATE_QUESTION:
		case PHASE_SHOWN:
			return [];
		default:
			throw new Error(`Unknown resting phase ${tablePosition.phase}`);
	}
};

export const applyCycleOpening = ({ tablePosition, rule, play, prepared }) => {
	tablePosition.owed = Object.fromEntries(
		tablePosition.seats.map(({ id }) => [id, []]),
	);
	tablePosition.rebuilds = 0;
	tablePosition.cardQuestions = {};
	tablePosition.finishingRound = null;
	rule.deal(
		tablePosition,
		{
			...play,
			dealRankedDeck: () => dealRankedDeck(tablePosition, play, prepared),
		},
		prepared,
	);
	applyOpenedCycleTurn(tablePosition, rule, play);
};

export const applyCycleAction = ({ tablePosition, action, rule, play }) => {
	const { seat, id } = action;
	switch (action.type) {
		case ACTION_DRAW:
			return drawOwedCard(tablePosition, rule, play);
		case ACTION_PLAY: {
			// a Collect card stays in the hand while it is asked: a right answer gives it up, a miss keeps it
			if (tablePosition.collect) {
				tablePosition.askedThisTurn = true;
				return play.applyQuestionOpening(id, [seat]);
			}
			const questionId = tablePosition.cardQuestions[id];
			play.applyCardMove({ id, from: formatHandZone(seat), to: ZONE_PILE });
			delete tablePosition.cardQuestions[id];
			tablePosition.askedThisTurn = true;
			if (tablePosition.lastCard)
				tablePosition.lastCard.pending = { id, dropsLeft: 0 };
			play.applyEvent(EVENT_PLAYED, { seat, id });
			return play.applyQuestionOpening(id, [seat], {
				questionId,
			});
		}
		case ACTION_VERDICT:
			return applyVerdict(tablePosition, action, rule);
		case ACTION_NEXT:
			return advanceCycle(tablePosition, rule, play);
		case ACTION_NAME_SUIT:
		case ACTION_REMOVE:
			if (rule.applyAfterVerdictChoice(tablePosition, action, play))
				return applyClosedCycleTurn({ tablePosition, rule, play });
			return;
		default:
			throw new Error(`Unknown table action ${action.type}`);
	}
};
