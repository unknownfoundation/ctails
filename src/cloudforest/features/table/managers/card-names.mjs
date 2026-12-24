// Spoken names follow the printed rank and caption.
import { findElement } from "../../../board-page.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { readCardFace, readCardNameFields } from "../adapters/card-face.mjs";

export function readCardOf(row) {
	return readCardFace(row, findElement);
}
export function formatCardName(card) {
	const { hasOwnName, name, rank, kind, caption } = readCardNameFields(
		card,
		findElement,
	);
	return hasOwnName ? name : formatSpokenCardName(rank, kind, caption);
}
function formatSpokenCardName(rank, kind, caption) {
	const card = formatWord("announce.card", {
		rank,
		kind: formatWord(`kind.${kind}`),
	});
	return formatWord("announce.cardCaption", { card, caption });
}
