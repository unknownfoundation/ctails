// A physical place can change hands without carrying the question last played there.

import {
	ACE_KIND,
	COURT_BAND,
	JOKER_KIND_ID,
	NUMBER_KIND,
} from "../consts/deck-vocabulary.mjs";

const buildCardPlace = (place, deck) => {
	const kind = Object.entries(deck.rankKinds).find(([, ranks]) =>
		ranks.includes(place.rank),
	)?.[0];
	if (!kind) throw new Error(`Unknown place rank: ${place.rank}`);
	const { suit, artId, ...physical } = place;
	const type = deck.difficultyByKind[kind];
	if (kind === JOKER_KIND_ID) {
		if (!deck.jokerPictureIds.includes(artId))
			throw new Error(`Unknown joker picture: ${artId}`);
		return { ...physical, kind, type, artId };
	}
	if (suit !== undefined && !deck.playSuits.includes(suit))
		throw new Error(`Unknown place suit: ${suit}`);
	let printedBand;
	if (kind === NUMBER_KIND) {
		printedBand = Object.entries(deck.numberPrintBands).find(([, ranks]) =>
			ranks.includes(place.rank),
		)?.[0];
	} else {
		if (kind === ACE_KIND) {
			printedBand = ACE_KIND;
		} else {
			printedBand = COURT_BAND;
		}
	}
	if (!printedBand) throw new Error(`No printed band for rank ${place.rank}`);
	return {
		...physical,
		kind,
		type,
		printedBand,
		...(suit !== undefined && { suit }),
	};
};

export const buildJokerFaces = (deck, jokerCount) => {
	return deck.jokerPictureIds.slice(0, jokerCount).map((artId) => ({
		rank: deck.rankKinds[JOKER_KIND_ID][0],
		artId,
	}));
};

export const buildIndexedCardPlace = (face, index, deck) => {
	return buildCardPlace({ id: `place-${index}`, ...face }, deck);
};

export const buildNumberedLastCardCopies = (places) => {
	// The place order survives a draw, a move and a restore, and returned places are appended.
	const counts = new Map();
	const copies = new Map();
	for (const { id, rank, suit, artId } of places) {
		const face = `${rank}/${artId ?? suit}`;
		const number = (counts.get(face) ?? 0) + 1;
		counts.set(face, number);
		copies.set(id, number);
	}
	return copies;
};
