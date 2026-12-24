import {
	HAND_CARD_ITEM,
	OWL_PROMPT_CLASS,
	SHORT_OWL_LINE,
	TABLE_SPEECH_CLASS,
	SUITS_CLASS,
} from "../consts/table-markup.mjs";

const TABLE_OWL = `.${OWL_PROMPT_CLASS}`;

const OWL_WORDS_CLASS = "owl-words";

export const paintLongOwl = (table, findElement, text) => {
	const prompt = findElement(TABLE_OWL, table);
	prompt.textContent = text;
	return prompt.parentElement.classList.contains(TABLE_SPEECH_CLASS);
};

export const paintDealOwlLine = ({ table, findElement, spoken, parts }) => {
	findElement(TABLE_OWL, table).textContent = spoken;
	findElement(SHORT_OWL_LINE, table).replaceChildren(...parts());
};

export const paintClearedOwlSpeech = (speech) => {
	for (const animation of speech.getAnimations()) animation.cancel();
};

export const paintOwlSpeech = ({
	speech,
	duration,
	hold,
	startMotionAnimation,
}) => {
	startMotionAnimation({
		element: speech,
		frames: [{ opacity: 1 }, { opacity: 1, offset: hold }, { opacity: 0 }],
		timing: { duration, fill: "forwards" },
	});
};

export const paintFullOwlLine = (table, findElement, parts) => {
	findElement(SHORT_OWL_LINE, table).replaceChildren(...parts());
};

export const paintShortOwlLine = (
	{ table, findElement, selectElements, buildTableElement, readCardOf },
	{ portrait, before, after, suit, suitLabel, joker, readSeat },
) => {
	const line = findElement(SHORT_OWL_LINE, table);
	const words = buildTableElement(
		"span",
		`${OWL_WORDS_CLASS} owl-short-words`,
		before,
	);
	if (suit) {
		const sign = findElement(
			`.${SUITS_CLASS} [data-suit="${globalThis.CSS.escape(suit)}"] .sign`,
			table,
		).cloneNode(true);
		sign.setAttribute("class", "suit-sign");
		sign.dataset.suit = suit;
		sign.removeAttribute("aria-hidden");
		sign.setAttribute("role", "img");
		sign.setAttribute("aria-label", suitLabel());
		words.append(sign, after ?? "");
	}
	line.replaceChildren(portrait, words);
	if (joker) {
		const row = selectElements(HAND_CARD_ITEM, readSeat()).find(
			(candidateRow) => candidateRow.dataset.card === joker,
		);
		const mark = findElement(".art", readCardOf(row)).cloneNode(true);
		mark.classList.replace("art", "owl-joker");
		line.append(mark);
	}
};
