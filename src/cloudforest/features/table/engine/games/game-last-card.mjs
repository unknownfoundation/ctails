// Suit and rank follow the last effective face, even when a missed court covers it.
import {
	JOKER_KIND_ID,
	NUMBER_KIND,
} from "../../../../engine/deck/deck-vocabulary.mjs";
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	PHASE_CHOOSE,
	PHASE_SHOWN,
	PHASE_JUDGED,
	PHASE_OWING,
	PHASE_REMOVE,
	PHASE_SUIT,
	END_DECKS_SPENT,
} from "../../../../consts/game-vocabulary.mjs";
import {
	LAST_CARD_QUEEN,
	resolvePendingCardEffect,
} from "./last-card-effect.mjs";
import { buildSeatRankings } from "../table-rank.mjs";

const lastCardStateKeys = ["followSuit", "followCard", "direction", "pending"];

export function buildLastCardGame({
	gameIds: game,
	findClockwiseSeat,
	formatHandZone,
	buildRankedSupply,
}) {
	function findFollowingSeat(
		table,
		seat,
		steps = table.rules.shared.starterAdvance,
	) {
		return findClockwiseSeat(
			table,
			seat,
			steps * table.lastCard.direction + table.seats.length,
		);
	}

	function buildRightPlayAfterAcknowledgement(table, id, seat) {
		const { kind } = table.cardPlaces[id];
		const rules = table.rules.game;
		const steps = [];
		const remaining = table.zones[formatHandZone(seat)].length;
		const effect = resolvePendingCardEffect({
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
		if (effect?.kind === JOKER_KIND_ID)
			steps.push({ kind: "choice", of: "suit", count: 1 });
		return steps;
	}

	function buildRightPlaySteps(table, id, seat) {
		const follow = buildFollowAfterVerdict(table, id, true);
		return [
			...(follow ? [follow] : []),
			...buildRightPlayAfterAcknowledgement(table, id, seat),
		];
	}

	return Object.freeze({
		id: game.lastCard,
		phases: [
			PHASE_CHOOSE,
			STATE_QUESTION,
			PHASE_SHOWN,
			PHASE_JUDGED,
			PHASE_OWING,
			PHASE_REMOVE,
			PHASE_SUIT,
		],
		endReasons: ["empty-hand", END_DECKS_SPENT],
		prepare: buildRankedSupply,
		deal(table, play) {
			table.lastCard = {
				followSuit: null,
				followCard: null,
				direction: 1,
				pending: null,
			};
			play.dealRankedDeck();
		},
		fits: isLastCardFollowable,
		hit: buildRightPlaySteps,
		miss: buildMissedPlaySteps,
		nextSeat: findFollowingSeat,
		applyVerdict(table, row) {
			const follow = buildFollowAfterVerdict(
				table,
				row.placeId,
				row.outcome === VERDICT_RIGHT,
			);
			if (follow) applyFollow(table, follow);
		},
		applyVerdictAcknowledgement: (table, row) =>
			applyLastCardAcknowledgement(
				table,
				row,
				buildRightPlayAfterAcknowledgement,
			),
		applyAfterVerdictChoice(table, action, play) {
			return applyLastCardChoice({
				table,
				action,
				play,
				formatHandZone,
				resolve: (...argumentsList) => this.resolve(...argumentsList),
			});
		},
		resolve: resolveLastCardChoice,
		keepsOnRebuild: listKeptLastCardFaces,
		wins: (table) =>
			table.zones[formatHandZone(table.turnSeat)].length
				? []
				: [table.turnSeat],
		rank: (table) =>
			buildSeatRankings(table, (seat) => table.answerCounts[seat].rightAnswers),
		isGamePositionValid: (table) =>
			isLastCardPositionValid(table, formatHandZone),
	});
}

function isLastCardFollowable(table, id) {
	const face = table.cardPlaces[id];
	const { followSuit, followCard } = table.lastCard;
	return (
		followSuit === null ||
		face.kind === JOKER_KIND_ID ||
		face.suit === followSuit ||
		face.rank === table.cardPlaces[followCard]?.rank
	);
}

function buildFollowAfterVerdict(table, id, isRight) {
	const { kind, suit } = table.cardPlaces[id];
	const follows =
		kind !== JOKER_KIND_ID &&
		(isRight || kind === NUMBER_KIND || table.lastCard.followSuit === null);
	return follows ? { kind: "follow", suit, card: id } : null;
}

function buildPenaltyAfterMiss(table, id, seat) {
	const { kind } = table.cardPlaces[id];
	const { count } = resolvePendingCardEffect({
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
	const follow = buildFollowAfterVerdict(table, id, false);
	return [buildPenaltyAfterMiss(table, id, seat), ...(follow ? [follow] : [])];
}

function applyFollow(table, step) {
	table.lastCard.followSuit = step.suit;
	table.lastCard.followCard = step.card;
}

function isLastCardPositionValid(table, formatHandZone) {
	const lastCardPosition = table.lastCard;
	if (
		!lastCardPosition ||
		Object.keys(lastCardPosition).length !== lastCardStateKeys.length ||
		!lastCardStateKeys.every((key) => Object.hasOwn(lastCardPosition, key)) ||
		![1, -1].includes(lastCardPosition.direction) ||
		(lastCardPosition.followSuit === null) !==
			(lastCardPosition.followCard === null)
	)
		return false;
	if (
		lastCardPosition.followCard !== null &&
		!(
			table.zones.pile.includes(lastCardPosition.followCard) &&
			table.rules.shared.deck.playSuits.includes(lastCardPosition.followSuit)
		)
	)
		return false;
	if (
		table.seats.some(
			({ id }) =>
				!table.zones[formatHandZone(id)].length &&
				id !== table.turnSeat &&
				!table.finishingRound?.reached.includes(id),
		)
	)
		return false;
	if (
		lastCardPosition.followCard === null &&
		table.zones.pile.some(
			(id) =>
				table.cardPlaces[id].kind !== JOKER_KIND_ID &&
				!(
					table.question &&
					!table.question.judged &&
					table.question.placeId === id
				),
		)
	)
		return false;
	return isPendingLastCardValid(table, formatHandZone);
}

function applyLastCardAcknowledgement(
	table,
	row,
	buildRightPlayAfterAcknowledgement,
) {
	const steps =
		row.outcome === VERDICT_RIGHT
			? buildRightPlayAfterAcknowledgement(table, row.placeId, row.seat)
			: [buildPenaltyAfterMiss(table, row.placeId, row.seat)];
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
				table.phase = step.of === "drop" ? PHASE_REMOVE : PHASE_SUIT;
				if (step.of === "drop") table.lastCard.pending.dropsLeft = step.count;
				return { awaitsChoice: true };
			default:
				break;
		}
	}
	return { next };
}

function applyLastCardChoice({ table, action, play, formatHandZone, resolve }) {
	const { seat, id } = action;
	if (action.type === "nameSuit") {
		applyFollow(table, resolve(table, "suit", action.suit)[0]);
		play.applyEvent("suitNamed", { seat, suit: action.suit });
		return true;
	}
	const drop = resolve(table, "drop", id)[0];
	play.applyCardMove({
		id: drop.card,
		from: formatHandZone(seat),
		to: "pile",
		options: {
			index: table.zones.pile.length - 1,
		},
	});
	delete table.cardQuestions[id];
	const count = table.zones[formatHandZone(seat)].length;
	play.applyEvent("shed", { id, seat, count });
	return !(--table.lastCard.pending.dropsLeft && count);
}

function resolveLastCardChoice(table, choice, value) {
	if (choice === "drop") return [{ kind: "drop", card: value }];
	if (choice === "suit")
		return [{ kind: "follow", suit: value, card: table.lastCard.pending.id }];
	throw new Error(`Unknown Last card choice ${choice}`);
}

function listKeptLastCardFaces(table) {
	const { followCard, pending } = table.lastCard;
	const kept = followCard ? [followCard] : [];
	if (pending && pending.id !== followCard) kept.push(pending.id);
	return kept;
}

function isPendingLastCardValid(table, formatHandZone) {
	const lastCardPosition = table.lastCard;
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
	if (table.phase === PHASE_REMOVE || table.phase === PHASE_SUIT) {
		if (
			last.outcome !== VERDICT_RIGHT ||
			!table.zones[formatHandZone(table.turnSeat)].length ||
			table.cardPlaces[pending.id].kind !==
				(table.phase === PHASE_REMOVE ? LAST_CARD_QUEEN : JOKER_KIND_ID)
		)
			return false;
	}
	return table.phase === PHASE_REMOVE
		? Number.isInteger(pending.dropsLeft) &&
				pending.dropsLeft >= 1 &&
				pending.dropsLeft <= table.rules.game.queenExtraCount
		: pending.dropsLeft === 0;
}
