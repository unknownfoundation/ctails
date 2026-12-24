// Flash keeps the remaining question order between boards and can deal from a new pass.
import { BANDS } from "../../../../engine/deck/deck-vocabulary.mjs";
import { buildShuffledCards } from "../deck/random-draws.mjs";
import { selectIndependentQuestions } from "../questions/evidence-supply.mjs";

const isAce = (card) => card.band === BANDS.at(-1);

export function countFlashBoards(rule, seats) {
	return rule.boardCountBySeats["forSeats" + seats];
}

export function findFlashBoardSize(rule, seats) {
	return rule.boardSizeBySeats["forSeats" + seats];
}

export function buildFlashSupply({ questions, random, answered, rule, seats }) {
	let independent = selectIndependentQuestions(questions, random, answered);
	const reservations = countFlashBoards(rule, seats) * rule.hardPlacesPerBoard;
	const aces = independent.filter(isAce).length;
	if (aces < reservations && questions.filter(isAce).length > aces) {
		const withAces = selectIndependentQuestions(
			questions,
			null,
			answered,
			isAce,
		);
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
}

export function selectFlashBoardQuestions({
	ordered,
	offset,
	size,
	hardPlaces,
	laterBoards,
	card,
}) {
	const questions = [];
	const available = [...ordered];
	while (questions.length < size) {
		const start = offset % available.length;
		const candidates = available.slice(start);
		const requested =
			questions.length < hardPlaces
				? BANDS.toReversed().find((band) =>
						candidates.some((id) => card(id).band === band),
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
			candidates.filter((id) => isAce(card(id))).length <= reserve;
		const index = requested
			? candidates.findIndex((id) => card(id).band === requested)
			: shouldHoldAce
				? candidates.findIndex((id) => !isAce(card(id)))
				: 0;
		const selected = start + Math.max(0, index);
		const [id] = available.splice(selected, 1);
		available.splice(start, 0, id);
		questions.push(id);
		offset++;
	}
	return { questions, ordered: available };
}
