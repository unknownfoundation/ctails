// A physical place can change hands without carrying the question last played there.

import {
	JOKER_KIND_ID,
	NUMBER_KIND,
} from "../../../../engine/deck/deck-vocabulary.mjs";
const ACE_KIND = "ace";
const COURT_BAND = "court";

export function hasConservedPlaceCount(placed, physicalCount) {
	return (
		placed.length === physicalCount && new Set(placed).size === physicalCount
	);
}

export function buildCardPlace(place, deck) {
	const kind = Object.entries(deck.rankKinds).find(([, ranks]) =>
		ranks.includes(place.rank),
	)?.[0];
	if (!kind) throw new Error(`Unknown place rank: ${place.rank}`);
	const { suit, artId, ...physical } = place;
	const type = deck.difficultyByKind[kind];
	if (kind === JOKER_KIND_ID) {
		const picture = artId ?? deck.jokerPictureIds[0];
		if (!deck.jokerPictureIds.includes(picture))
			throw new Error(`Unknown joker picture: ${picture}`);
		return { ...physical, kind, type, artId: picture };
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
}

export function buildNumberedLastCardCopies(places) {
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
}
