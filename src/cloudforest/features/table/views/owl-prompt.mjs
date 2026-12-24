import { HAND_CARD_ITEM, SHORT_OWL_LINE } from "../consts/table-markup.mjs";

const capturedOwlNameSlotPattern = /(\{(?:name|answerer)\})/;

const TABLE_OWL = ".owl-prompt";

export function paintLongOwl(table, findElement, text) {
	const prompt = findElement(TABLE_OWL, table);
	prompt.textContent = text;
	return prompt.parentElement?.classList.contains("table-speech");
}

export function paintDealOwlLine({ table, findElement, spoken, parts }) {
	findElement(TABLE_OWL, table).textContent = spoken;
	findElement(SHORT_OWL_LINE, table).replaceChildren(...parts());
}

export function stopOwlSpeech(table, findElement) {
	const speech = findElement(".table-speech", table);
	for (const animation of speech.getAnimations()) animation.cancel();
	return speech;
}

export function paintOwlSpeech({
	speech,
	duration,
	hold,
	startMotionAnimation,
}) {
	startMotionAnimation({
		element: speech,
		frames: [{ opacity: 1 }, { opacity: 1, offset: hold }, { opacity: 0 }],
		timing: { duration, fill: "forwards" },
	});
}

export function drawOwlLine({ buildTableElement, template, fields, animals }) {
	return template.split(capturedOwlNameSlotPattern).flatMap((part) => {
		const slot = part.slice(1, -1);
		if (Object.hasOwn(animals, slot) && part === `{${slot}}`)
			return [
				buildOwlPortrait(
					buildTableElement,
					animals[slot](),
					fields[slot] ?? "",
				),
			];
		const words = part.replace(
			/\{(\w+)\}/g,
			(_match, key) => fields[key] ?? "",
		);
		return words.trim() ? [buildTableElement("span", "owl-words", words)] : [];
	});
}

function buildOwlPortrait(buildTableElement, animal, description = "") {
	const portrait = buildTableElement("img", "owl-actor");
	portrait.src = `../shared/animals/${animal}.svg`;
	portrait.alt = description;
	return portrait;
}

export function paintFullOwlLine(table, findElement, parts) {
	findElement(SHORT_OWL_LINE, table).replaceChildren(...parts());
}

export function paintShortOwlLine(
	{ table, findElement, selectElements, buildTableElement, readCardOf },
	{ animal, before, after, suit, suitLabel, joker, readSeat },
	escapeSelector = globalThis.CSS?.escape,
) {
	const line = findElement(SHORT_OWL_LINE, table);
	const seat = buildOwlPortrait(buildTableElement, animal);
	const words = buildTableElement("span", "owl-words owl-short-words", before);
	if (suit) {
		const sign = findElement(
			`.suits [data-suit="${escapeSelector(suit)}"] .sign`,
			table,
		).cloneNode(true);
		sign.setAttribute("class", "suit-sign");
		sign.dataset.suit = suit;
		sign.removeAttribute("aria-hidden");
		sign.setAttribute("role", "img");
		sign.setAttribute("aria-label", suitLabel());
		words.append(sign, after ?? "");
	}
	line.replaceChildren(seat, words);
	if (joker) {
		const row = selectElements(HAND_CARD_ITEM, readSeat()).find(
			(candidateRow) => candidateRow.dataset.card === joker,
		);
		const mark = findElement(".art", readCardOf(row)).cloneNode(true);
		mark.classList.replace("art", "owl-joker");
		line.append(mark);
	}
}
