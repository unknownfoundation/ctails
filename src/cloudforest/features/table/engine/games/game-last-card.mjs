// Suit and rank follow the last effective face, even when a missed court covers it.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../../../consts/game-vocabulary.mjs";
import {
	LAST_CARD_JOKER,
	LAST_CARD_QUEEN,
	LAST_CARD_NUMBER,
	pendingCardEffect,
} from "./last-card-effect.mjs";
import { rankSeats } from "../table-rank.mjs";

const LAST_CARD_STATE_KEYS = [
	"followSuit",
	"followCard",
	"direction",
	"pending",
];

export function createLastCardGame({
	GAME,
	clockwiseSeat,
	handZone,
	prepareRankedGame,
}) {
	function findFollowingSeat(
		table,
		seat,
		steps = table.rules.shared.starterAdvance,
	) {
		return clockwiseSeat(
			table,
			seat,
			steps * table.lastCard.direction + table.seats.length,
		);
	}

	function rightPlayAfterAcknowledgement(table, id, seat) {
		const { kind } = table.cardPlaces[id];
		const rules = table.rules.game;
		const steps = [];
		const remaining = table.zones[handZone(seat)].length;
		const effect = pendingCardEffect({
			kind,
			remaining,
			rule: rules,
			outcome: VERDICT_RIGHT,
		});
		if (effect?.kind === "jack")
			steps.push({
				kind: "nextSeat",
				seat: findFollowingSeat(
					table,
					seat,
					table.rules.shared.starterAdvance + effect.count,
				),
			});
		if (effect?.kind === LAST_CARD_QUEEN)
			steps.push({ kind: "choice", of: "drop", count: effect.count });
		if (effect?.kind === "king")
			steps.push({
				kind: "owe",
				seat: findFollowingSeat(table, seat),
				reason: "king",
				count: effect.count,
			});
		if (effect?.kind === "ace") {
			steps.push({ kind: "reverse" });
			if (table.seats.length === rules.aceReplaySeatCount)
				steps.push({ kind: "nextSeat", seat });
		}
		if (effect?.kind === LAST_CARD_JOKER)
			steps.push({ kind: "choice", of: "suit", count: 1 });
		return steps;
	}

	function buildRightPlaySteps(table, id, seat) {
		const follow = followAfterVerdict(table, id, true);
		return [
			...(follow ? [follow] : []),
			...rightPlayAfterAcknowledgement(table, id, seat),
		];
	}

	return Object.freeze({
		id: GAME.lastCard,
		phases: [
			"choose",
			STATE_QUESTION,
			"shown",
			"judged",
			"owing",
			"remove",
			"suit",
		],
		endReasons: ["empty-hand", "decks-spent"],
		prepare: prepareRankedGame,
		deal(table, play) {
			table.lastCard = {
				followSuit: null,
				followCard: null,
				direction: 1,
				pending: null,
			};
			play.dealRankedDeck();
		},
		fits: canFollowLastCard,
		hit: buildRightPlaySteps,
		miss: buildMissedPlaySteps,
		nextSeat: findFollowingSeat,
		applyVerdict(table, row) {
			const follow = followAfterVerdict(
				table,
				row.placeId,
				row.outcome === VERDICT_RIGHT,
			);
			if (follow) acceptFollow(table, follow);
		},
		acknowledgeVerdict: (table, row) =>
			applyLastCardAcknowledgement(table, row, rightPlayAfterAcknowledgement),
		chooseAfterVerdict(table, action, play) {
			return applyLastCardChoice(table, action, play, handZone, (...args) =>
				this.resolve(...args),
			);
		},
		resolve: resolveLastCardChoice,
		keepsOnRebuild: keepLastCardFaces,
		wins: (table) =>
			table.zones[handZone(table.turnSeat)].length ? [] : [table.turnSeat],
		rank: (table) =>
			rankSeats(table, (seat) => table.answerCounts[seat].rightAnswers),
		validate: (table) => isLastCardPositionValid(table, handZone),
	});
}

function canFollowLastCard(table, id) {
	const face = table.cardPlaces[id];
	const { followSuit, followCard } = table.lastCard;
	return (
		followSuit === null ||
		face.kind === LAST_CARD_JOKER ||
		face.suit === followSuit ||
		face.rank === table.cardPlaces[followCard]?.rank
	);
}

function followAfterVerdict(table, id, isRight) {
	const { kind, suit } = table.cardPlaces[id];
	const follows =
		kind !== LAST_CARD_JOKER &&
		(isRight ||
			kind === LAST_CARD_NUMBER ||
			table.lastCard.followSuit === null);
	return follows ? { kind: "follow", suit, card: id } : null;
}

function penaltyAfterMiss(table, id, seat) {
	const { kind } = table.cardPlaces[id];
	const { count } = pendingCardEffect({
		kind,
		outcome: VERDICT_WRONG,
		rule: table.rules.game,
	});
	return {
		kind: "owe",
		seat,
		reason: kind === "king" ? "king" : "penalty",
		count,
	};
}

function buildMissedPlaySteps(table, id, seat) {
	const follow = followAfterVerdict(table, id, false);
	return [penaltyAfterMiss(table, id, seat), ...(follow ? [follow] : [])];
}

function acceptFollow(table, step) {
	table.lastCard.followSuit = step.suit;
	table.lastCard.followCard = step.card;
}

function isLastCardPositionValid(table, handZone) {
	const lastCardPosition = table.lastCard;
	if (
		!lastCardPosition ||
		Object.keys(lastCardPosition).length !== LAST_CARD_STATE_KEYS.length ||
		!LAST_CARD_STATE_KEYS.every((key) =>
			Object.hasOwn(lastCardPosition, key),
		) ||
		![1, -1].includes(lastCardPosition.direction) ||
		(lastCardPosition.followSuit === null) !==
			(lastCardPosition.followCard === null)
	)
		return false;
	if (
		lastCardPosition.followCard !== null &&
		(!table.zones.pile.includes(lastCardPosition.followCard) ||
			!table.rules.shared.deck.playSuits.includes(lastCardPosition.followSuit))
	)
		return false;
	if (
		table.seats.some(
			({ id }) =>
				!table.zones[handZone(id)].length &&
				id !== table.turnSeat &&
				!table.finishingRound?.reached.includes(id),
		)
	)
		return false;
	if (
		lastCardPosition.followCard === null &&
		table.zones.pile.some(
			(id) =>
				table.cardPlaces[id].kind !== LAST_CARD_JOKER &&
				!(
					table.question &&
					!table.question.judged &&
					table.question.placeId === id
				),
		)
	)
		return false;
	if (!table.askedThisTurn) return lastCardPosition.pending === null;
	const pending = lastCardPosition.pending,
		last = table.ledger.attempts.at(-1);
	if (
		!pending ||
		Object.keys(pending).length !== 2 ||
		last?.seat !== table.turnSeat ||
		pending.id !== last?.placeId ||
		!table.zones.pile.includes(pending.id)
	)
		return false;
	if (table.phase === "remove" || table.phase === "suit") {
		if (
			last.outcome !== VERDICT_RIGHT ||
			!table.zones[handZone(table.turnSeat)].length ||
			table.cardPlaces[pending.id].kind !==
				(table.phase === "remove" ? LAST_CARD_QUEEN : LAST_CARD_JOKER)
		)
			return false;
	}
	return table.phase === "remove"
		? Number.isInteger(pending.dropsLeft) &&
				pending.dropsLeft >= 1 &&
				pending.dropsLeft <= table.rules.game.queenExtraCount
		: pending.dropsLeft === 0;
}

function applyLastCardAcknowledgement(
	table,
	row,
	rightPlayAfterAcknowledgement,
) {
	const steps =
		row.outcome === VERDICT_RIGHT
			? rightPlayAfterAcknowledgement(table, row.placeId, row.seat)
			: [penaltyAfterMiss(table, row.placeId, row.seat)];
	let next;
	for (const step of steps) {
		switch (step.kind) {
			case "owe":
				table.owed[step.seat].push({ reason: step.reason, count: step.count });
				break;
			case "nextSeat":
				next = step.seat;
				break;
			case "reverse":
				table.lastCard.direction *= -1;
				break;
			case "choice":
				table.phase = step.of === "drop" ? "remove" : "suit";
				if (step.of === "drop") table.lastCard.pending.dropsLeft = step.count;
				return { awaitsChoice: true };
		}
	}
	return { next };
}

function applyLastCardChoice(table, action, play, handZone, resolve) {
	const { seat, id } = action;
	if (action.type === "nameSuit") {
		acceptFollow(table, resolve(table, "suit", action.suit)[0]);
		play.emit("suitNamed", { seat, suit: action.suit });
		return true;
	}
	const drop = resolve(table, "drop", id)[0];
	play.move(drop.card, handZone(seat), "pile", {
		index: table.zones.pile.length - 1,
	});
	delete table.cardQuestions[id];
	const count = table.zones[handZone(seat)].length;
	play.emit("shed", { id, seat, count });
	return !(--table.lastCard.pending.dropsLeft && count);
}

function resolveLastCardChoice(table, choice, value) {
	if (choice === "drop") return [{ kind: "drop", card: value }];
	if (choice === "suit")
		return [{ kind: "follow", suit: value, card: table.lastCard.pending.id }];
	throw new Error("Unknown Last card choice " + choice);
}

function keepLastCardFaces(table) {
	const { followCard, pending } = table.lastCard;
	const kept = followCard ? [followCard] : [];
	if (pending && pending.id !== followCard) kept.push(pending.id);
	return kept;
}
