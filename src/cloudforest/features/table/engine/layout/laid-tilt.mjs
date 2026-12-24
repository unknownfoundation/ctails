// How a card lies in an open hand when it is laid by hand: a small tilt fixed by the card itself, so the same card always lies the
// same way and no render draws it anew. The share is of the maximum turn in the table layout configuration.
import { FNV_OFFSET, FNV_PRIME } from "../../consts/fnv-hash.mjs";

// FNV-1a over the card's id: a plain, well-spread hash that needs no random source and gives the same number in every page
// the share is cut to thousandths on each side of the middle, so the tilt stays a plain number a stylesheet can multiply
const SHARES_ON_EACH_SIDE = 1000;

export const calculateLaidTiltShare = (cardId) => {
	let hash = FNV_OFFSET;
	for (const character of cardId)
		hash = Math.imul(hash ^ character.codePointAt(0), FNV_PRIME);
	const unsigned = hash >>> 0;
	return (unsigned % (2 * SHARES_ON_EACH_SIDE + 1)) / SHARES_ON_EACH_SIDE - 1;
};
