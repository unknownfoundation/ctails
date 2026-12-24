// Spoken names follow the printed rank and caption.
import { findElement } from "../../../adapters/board-page.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { readCardFace, readCardNameFields } from "../adapters/card-face.mjs";

export const readCardOf = (row) => {
	return readCardFace(row, findElement);
};

export const formatCardCaption = (card, caption, word) => {
	return caption ? word("announce.cardCaption", { card, caption }) : card;
};

const formatSpokenCardName = (rank, kind, caption) => {
	const card = formatWord("announce.card", {
		rank,
		kind: formatWord(`kind.${kind}`),
	});
	return formatCardCaption(card, caption, formatWord);
};

export const formatCardName = (card) => {
	const { hasOwnName, name, rank, kind, caption } = readCardNameFields(
		card,
		findElement,
	);
	return hasOwnName ? name : formatSpokenCardName(rank, kind, caption);
};
