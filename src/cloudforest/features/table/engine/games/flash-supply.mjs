// Flash keeps the remaining question order between boards and can deal from a new pass.

import { BANDS } from "../../../../consts/deck-vocabulary.mjs";
import { buildSeatCountKey } from "../../../../engine/table-seats.mjs";
import { buildShuffledCards } from "../deck/random-draws.mjs";
import { selectIndependentQuestions } from "../questions/evidence-supply.mjs";

const isAce = (card) => card.band === BANDS.at(-1);

export const countFlashBoards = (rule, seats) => {
	return rule.boardCountBySeats[buildSeatCountKey(seats)];
};

export const findFlashBoardSize = (rule, seats) => {
	return rule.boardSizeBySeats[buildSeatCountKey(seats)];
};

export const buildFlashSupply = ({
	questions,
	random,
	answered,
	rule,
	seats,
}) => {
	let independent = selectIndependentQuestions({ questions, random, answered });
	const reservations = countFlashBoards(rule, seats) * rule.hardPlacesPerBoard;
	const aces = independent.filter(isAce).length;
	if (aces < reservations && questions.filter(isAce).length > aces) {
		const withAces = selectIndependentQuestions({
			questions,
			random: null,
			answered,
			preferred: isAce,
		});
		if (withAces.filter(isAce).length > aces) independent = withAces;
	}
	const ordered = buildShuffledCards(
		independent.map((card) => card.id),
		random,
	).sort(
		(first, second) =>
			Number(answered.has(first)) - Number(answered.has(second)),
	);
	return { ordered };
};

export const selectFlashBoardQuestions = ({
	ordered,
	offset,
	size,
	hardPlaces,
	laterBoards,
	card,
}) => {
	const questions = [];
	const available = [...ordered];
	while (questions.length < size) {
		const start = offset % available.length;
		const candidates = available.slice(start);
		const requested =
			questions.length < hardPlaces
				? BANDS.toReversed().find((band) =>
						candidates.some((candidateId) => card(candidateId).band === band),
					)
				: null;
		// A later board needs its own ace if it starts before this pass has cleared.
		const reserve = Math.min(
			laterBoards * hardPlaces,
			candidates.length - (size - questions.length),
		);
		const shouldHoldAce =
			!requested &&
			reserve > 0 &&
			isAce(card(candidates[0])) &&
			candidates.filter((candidateId) => isAce(card(candidateId))).length <=
				reserve;
		let index;
		if (requested) {
			index = candidates.findIndex(
				(candidateId) => card(candidateId).band === requested,
			);
		} else {
			if (shouldHoldAce) {
				index = candidates.findIndex(
					(candidateId) => !isAce(card(candidateId)),
				);
			} else {
				index = 0;
			}
		}
		const selected = start + Math.max(0, index);
		const [id] = available.splice(selected, 1);
		available.splice(start, 0, id);
		questions.push(id);
		offset++;
	}
	return { questions, ordered: available };
};
