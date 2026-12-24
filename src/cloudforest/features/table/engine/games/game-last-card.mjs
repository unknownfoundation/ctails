// Suit and rank follow the last effective face, even when a missed court covers it.
import {
	ACE_KIND,
	JACK_KIND,
	JOKER_KIND_ID,
	KING_KIND,
	NUMBER_KIND,
	QUEEN_KIND,
} from "../../../../consts/deck-vocabulary.mjs";
import {
	ACTION_NAME_SUIT,
	EFFECT_PLAY_AGAIN,
	END_DECKS_SPENT,
	END_EMPTY_HAND,
	EVENT_SHED,
	EVENT_SUIT_NAMED,
	GAME,
	PHASE_REMOVE,
	PHASE_SUIT,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	ZONE_PILE,
} from "../../../../consts/game-vocabulary.mjs";
import { resolvePendingCardEffect } from "../../../../engine/resolve-pending-card-effect.mjs";
import {
	DEBT_KING,
	DEBT_MISSED_KING,
	DEBT_PENALTY,
} from "../../consts/table-vocabulary.mjs";
import { findClockwiseSeat, formatHandZone } from "../hands.mjs";
import { buildRankedSupply } from "../questions/ranked-supply.mjs";
import { buildSeatRankings } from "../table-rank.mjs";

const isLastCardFollowable = (tablePosition, id) => {
	const face = tablePosition.cardPlaces[id];
	const { followSuit, followCard } = tablePosition.lastCard;
	return (
		followSuit === null ||
		face.kind === JOKER_KIND_ID ||
		face.suit === followSuit ||
		face.rank === tablePosition.cardPlaces[followCard]?.rank
	);
};

const buildFollowAfterVerdict = (tablePosition, id, isRight) => {
	const { kind, suit } = tablePosition.cardPlaces[id];
	const follows =
		kind !== JOKER_KIND_ID &&
		(isRight ||
			kind === NUMBER_KIND ||
			tablePosition.lastCard.followSuit === null);
	return follows ? { kind: "follow", suit, card: id } : null;
};

const buildPenaltyAfterMiss = (tablePosition, id, seat) => {
	const { kind } = tablePosition.cardPlaces[id];
	const { count } = resolvePendingCardEffect({
		kind,
		outcome: VERDICT_WRONG,
		rule: tablePosition.rules.game,
	});
	return {
		kind: "owe",
		seat,
		reason: kind === KING_KIND ? DEBT_MISSED_KING : DEBT_PENALTY,
		count,
	};
};

const applyFollow = (tablePosition, step) => {
	tablePosition.lastCard.followSuit = step.suit;
	tablePosition.lastCard.followCard = step.card;
};

const applyLastCardChoice = ({ tablePosition, action, play }) => {
	const { seat, id } = action;
	if (action.type === ACTION_NAME_SUIT) {
		applyFollow(tablePosition, {
			suit: action.suit,
			card: tablePosition.lastCard.pending.id,
		});
		play.applyEvent(EVENT_SUIT_NAMED, { seat, suit: action.suit });
		return true;
	}
	play.applyCardMove({
		id,
		from: formatHandZone(seat),
		to: ZONE_PILE,
		options: {
			index: tablePosition.zones[ZONE_PILE].length - 1,
		},
	});
	delete tablePosition.cardQuestions[id];
	const count = tablePosition.zones[formatHandZone(seat)].length;
	play.applyEvent(EVENT_SHED, { id, seat, count });
	return !(--tablePosition.lastCard.pending.dropsLeft && count);
};

const listKeptLastCardFaces = (tablePosition) => {
	const { followCard, pending } = tablePosition.lastCard;
	const kept = followCard ? [followCard] : [];
	if (pending && pending.id !== followCard) kept.push(pending.id);
	return kept;
};

const findFollowingSeat = (
	tablePosition,
	seat,
	steps = tablePosition.rules.shared.turnStep,
) => {
	return findClockwiseSeat(
		tablePosition,
		seat,
		steps * tablePosition.lastCard.direction + tablePosition.seats.length,
	);
};

const buildRightPlayAfterAcknowledgement = (tablePosition, id, seat) => {
	const { kind } = tablePosition.cardPlaces[id];
	const rules = tablePosition.rules.game;
	const steps = [];
	const remaining = tablePosition.zones[formatHandZone(seat)].length;
	const effect = resolvePendingCardEffect({
		kind,
		remaining,
		rule: rules,
		outcome: VERDICT_RIGHT,
		finishingRound: tablePosition.finishingRound,
		seatCount: tablePosition.seats.length,
	});
	if (effect?.kind === JACK_KIND)
		steps.push({
			kind: "nextSeat",
			seat: findFollowingSeat(
				tablePosition,
				seat,
				tablePosition.rules.shared.turnStep + effect.count,
			),
		});
	if (effect?.kind === QUEEN_KIND)
		steps.push({ kind: "choice", of: "drop", count: effect.count });
	if (effect?.kind === KING_KIND)
		steps.push({
			kind: "owe",
			seat: findFollowingSeat(tablePosition, seat),
			reason: DEBT_KING,
			count: effect.count,
		});
	if (effect?.kind === ACE_KIND) steps.push({ kind: "reverse" });
	if (effect?.kind === EFFECT_PLAY_AGAIN)
		steps.push({ kind: "nextSeat", seat });
	if (effect?.kind === JOKER_KIND_ID)
		steps.push({ kind: "choice", of: "suit", count: 1 });
	return steps;
};

const applyLastCardAcknowledgement = (tablePosition, row) => {
	const steps =
		row.outcome === VERDICT_RIGHT
			? buildRightPlayAfterAcknowledgement(tablePosition, row.placeId, row.seat)
			: [buildPenaltyAfterMiss(tablePosition, row.placeId, row.seat)];
	let next;
	for (const step of steps) {
		switch (step.kind) {
			case "owe":
				tablePosition.owed[step.seat].push({
					reason: step.reason,
					count: step.count,
				});
				break;
			case "nextSeat":
				next = step.seat;
				break;
			case "reverse":
				tablePosition.lastCard.direction *= -1;
				break;
			case "choice":
				tablePosition.phase = step.of === "drop" ? PHASE_REMOVE : PHASE_SUIT;
				if (step.of === "drop")
					tablePosition.lastCard.pending.dropsLeft = step.count;
				return { awaitsChoice: true };
			default:
				break;
		}
	}
	return { next };
};

export const buildLastCardGame = () => {
	return Object.freeze({
		id: GAME.lastCard,
		endReasons: [END_EMPTY_HAND, END_DECKS_SPENT],
		prepare: buildRankedSupply,
		deal(tablePosition, play) {
			tablePosition.lastCard = {
				followSuit: null,
				followCard: null,
				direction: 1,
				pending: null,
				playedSeats: [],
			};
			play.dealRankedDeck();
		},
		fits: isLastCardFollowable,
		nextSeat: findFollowingSeat,
		applyVerdict(tablePosition, row) {
			const follow = buildFollowAfterVerdict(
				tablePosition,
				row.placeId,
				row.outcome === VERDICT_RIGHT,
			);
			if (follow) applyFollow(tablePosition, follow);
		},
		applyVerdictAcknowledgement: applyLastCardAcknowledgement,
		applyAfterVerdictChoice(tablePosition, action, play) {
			return applyLastCardChoice({
				tablePosition,
				action,
				play,
			});
		},
		keepsOnRebuild: listKeptLastCardFaces,
		wins: (tablePosition) =>
			tablePosition.zones[formatHandZone(tablePosition.turnSeat)].length
				? []
				: [tablePosition.turnSeat],
		rank: (tablePosition) =>
			buildSeatRankings(
				tablePosition,
				(seat) => tablePosition.answerCounts[seat].rightAnswers,
			),
	});
};
