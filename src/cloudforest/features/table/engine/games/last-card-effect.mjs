// The preview needs the effect count that the game applies after a verdict.
import { resolvePendingCardEffect } from "../../../../engine/resolve-pending-card-effect.mjs";

import { formatHandZone } from "../hands.mjs";

export const resolveQuestionCardEffect = (tablePosition, outcome) => {
	const question = tablePosition.question;
	const { kind } = tablePosition.cardPlaces[question.placeId];
	const remaining =
		tablePosition.zones[formatHandZone(question.seats[0])].length;
	return resolvePendingCardEffect({
		kind,
		outcome,
		remaining,
		rule: tablePosition.rules.game,
		finishingRound: tablePosition.finishingRound,
		seatCount: tablePosition.seats.length,
	});
};

export const resolveCardFaceEffect = (tablePosition, place) => {
	// Outside the finishing round the printed face shows its potential effect.
	const hand =
		tablePosition.finishingRound &&
		tablePosition.seats
			.map(({ id }) => tablePosition.zones[formatHandZone(id)])
			.find((cards) => cards.includes(place.id));
	let remaining;
	if (tablePosition.finishingRound) {
		remaining = hand
			? hand.length - 1
			: tablePosition.zones[formatHandZone(tablePosition.turnSeat)].length;
	}
	return resolvePendingCardEffect({
		kind: place.kind,
		remaining,
		rule: tablePosition.rules.game,
		seatCount: tablePosition.seats.length,
		finishingRound: tablePosition.finishingRound,
	});
};
