// Spoken names follow the printed rank and caption.
import { $ } from "../../../board-page.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { readCardFace, readCardNameFields } from "../adapters/card-face.mjs";

export function cardOf(row) {
	return readCardFace(row, $);
}
export function cardName(card) {
	const { hasOwnName, name, rank, kind, caption } = readCardNameFields(card, $);
	return hasOwnName ? name : spokenCardName(rank, kind, caption);
}
function spokenCardName(rank, kind, caption) {
	const card = word("announce.card", { rank, kind: word("kind." + kind) });
	return word("announce.cardCaption", { card, caption });
}
