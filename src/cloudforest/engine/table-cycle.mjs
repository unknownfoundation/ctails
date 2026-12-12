// The cycle owns moves between zones, owed presses and the order in which turns close.
import { isDeckSupplyDue } from "./deck/card-deck.mjs";
import {
	OPEN_QUESTION_PHASE,
	RIGHT_VERDICT,
} from "./questions/question-ledger.mjs";
import {
	countDecksLeft,
	ensureDeck,
	dealRankedDeck,
} from "./deck/card-deck.mjs";
import { bindQuestion } from "./questions/question-ledger.mjs";
import { handZone, orderSeatsFromStarter } from "./hands.mjs";

export function cycleActions(table, rule, access) {
	const seat = table.turnSeat;
	const hand = table.zones[handZone(seat)];
	switch (table.phase) {
		case "owing":
			return [{ type: "draw", seat }];
		case "choose": {
			const playable = hand.filter((id) => rule.fits(table, id));
			return playable.length
				? playable.map((id) => ({ type: "play", seat, id }))
				: [{ type: "draw", seat }];
		}
		case "ready":
			return rule.sources(table, access);
		case "judged":
			return [
				{ type: "next", seat, ...(!table.ladder && { id: table.question.id }) },
			];
		case "remove":
			return hand.map((id) => ({ type: "remove", seat, id }));
		case "suit":
			return table.rules.shared.deck.playSuits.map((suit) => ({
				type: "nameSuit",
				seat,
				suit,
			}));
		case OPEN_QUESTION_PHASE:
		case "shown":
			return [];
		default:
			throw new Error("Unknown resting phase " + table.phase);
	}
}

function supplyDue(table, rule, play) {
	if (!table.endReason && isDeckSupplyDue(table, rule))
		ensureDeck(table, rule, play);
}

function openCycleTurn(table, rule, play) {
	table.takenThisTurn = 0;
	table.askedThisTurn = false;
	table.phase = table.owed[table.turnSeat].length
		? "owing"
		: table.collect
			? "ready"
			: "choose";
	supplyDue(table, rule, play);
	if (!table.endReason) play.emit("turnOpened", { seat: table.turnSeat });
}

export function startCycle(table, rule, play, prepared) {
	table.owed = Object.fromEntries(table.seats.map(({ id }) => [id, []]));
	table.rebuilds = 0;
	table.cardQuestions = {};
	table.finishingRound = null;
	rule.deal(
		table,
		{ ...play, dealRankedDeck: () => dealRankedDeck(table, play, prepared) },
		prepared,
	);
	openCycleTurn(table, rule, play);
}

function checkFinishers(table, rule, play) {
	if (table.results.at(-1)?.outcome !== RIGHT_VERDICT) return;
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
	const order = orderSeatsFromStarter(seats, table.starter);
	const toPlay = order
		.slice(order.indexOf(table.turnSeat) + 1)
		.filter((id) => !winners.includes(id));
	round = table.finishingRound = { reached: [...winners], toPlay };
	play.emit("roundFinishing", structuredClone(round));
}

function closeCycleTurn(table, rule, play, next) {
	table.completedTurns++;
	const seat = table.turnSeat;
	if (table.lastCard) table.lastCard.pending = null;
	checkFinishers(table, rule, play);
	const round = table.finishingRound;
	if (round) {
		round.toPlay = round.toPlay.filter((id) => id !== seat);
		next = round.toPlay[0];
		const kings = Object.values(table.owed).flat();
		for (const { id } of table.seats) table.owed[id] = [];
		if (!next) return play.end(rule.endReasons[0]);
		table.owed[next].push(...kings);
	}
	if (table.collect) supplyDue(table, rule, play);
	if (table.endReason) return;
	table.turnSeat = next ?? rule.nextSeat(table, seat);
	openCycleTurn(table, rule, play);
}

function emptyDeckEvent(table, play) {
	if (!table.zones.deck.length)
		play.emit("deckEmptied", { decksLeft: countDecksLeft(table) });
}

function takeOne(table, rule, play) {
	const seat = table.turnSeat,
		owed = table.owed[seat];
	const debt = owed[0];
	const hand = table.zones[handZone(seat)];
	const id = table.zones.deck.shift();
	hand.push(id);
	if (!table.collect) bindQuestion(table, id, play.random);
	table.takenThisTurn++;
	play.emit("drew", { seat, id, count: hand.length });
	emptyDeckEvent(table, play);
	if (debt && --debt.count === 0) owed.shift();
	if (!owed.length && table.askedThisTurn)
		return closeCycleTurn(table, rule, play);
	table.phase = owed.length ? "owing" : "choose";
	supplyDue(table, rule, play);
}

function applyVerdict(table, action, rule) {
	const row = action.rows[0];
	rule.applyVerdict?.(table, row);
	table.phase = "judged";
}

function continueCycle(table, rule, play) {
	const row = table.results.at(-1);
	table.question = null;
	const { next, awaitsChoice } =
		rule.acknowledgeVerdict?.(table, row, play) ?? {};
	if (awaitsChoice) return;
	if (table.owed[table.turnSeat].length) {
		table.phase = "owing";
		return supplyDue(table, rule, play);
	}
	return closeCycleTurn(table, rule, play, next);
}

export function stepCycle(table, action, rule, play) {
	const { seat, id } = action;
	switch (action.type) {
		case "draw":
			return takeOne(table, rule, play);
		case "play": {
			// a Collect card stays in the hand while it is asked: a right answer gives it up, a miss keeps it
			if (table.collect) {
				table.askedThisTurn = true;
				return play.open(id, [seat], { zone: handZone(seat) });
			}
			const questionId = table.cardQuestions[id];
			play.move(id, handZone(seat), "pile");
			delete table.cardQuestions[id];
			table.askedThisTurn = true;
			if (table.lastCard) table.lastCard.pending = { id, dropsLeft: 0 };
			play.emit("played", { seat, id });
			return play.open(id, [seat], { zone: "pile", questionId });
		}
		case "verdict":
			return applyVerdict(table, action, rule);
		case "next":
			return continueCycle(table, rule, play);
		case "nameSuit":
		case "remove":
			if (rule.chooseAfterVerdict(table, action, play))
				return closeCycleTurn(table, rule, play);
			return;
		default:
			throw new Error("Unknown table action " + action.type);
	}
}
