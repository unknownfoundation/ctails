import {
	DECK_STACK,
	HAND,
	HEAP,
	PILE,
	SEAT,
	SEAT_ANIMAL_NAME,
	SEAT_IS_TURN,
	SEAT_NAME,
	TABLE_TIMER,
} from "../consts/table-markup.mjs";

export const readTurnSeat = (table, findElement, seats) =>
	findElement(SEAT_IS_TURN, table) || seats[0];

export function paintSeatPosition(seat, place, hidden) {
	seat.dataset.at = place;
	seat.hidden = hidden;
}

export function paintTableCentre(table, findElement, { deck, pile, timer }) {
	const heap = findElement(HEAP, table);
	findElement(DECK_STACK, heap).hidden = !deck;
	const paintedPile = findElement(PILE, heap);
	if (paintedPile) paintedPile.hidden = !pile;
	findElement(TABLE_TIMER, heap).hidden = !timer;
	heap.hidden = !(deck || pile || timer);
}

export function applyHandRailToggle(button, findElement) {
	const seat = button.closest(SEAT);
	const open = seat.toggleAttribute("data-hand-open");
	button.setAttribute("aria-expanded", String(open));
	return findElement(HAND, seat);
}

export const readSeatName = (seat, findElement) =>
	findElement(SEAT_NAME, seat).textContent;

export function paintPortraitLabel({
	seat,
	findElement,
	selectElements,
	label,
	formatWordParts,
}) {
	const portrait = findElement(SEAT_ANIMAL_NAME, seat);
	portrait.textContent = label;
	portrait.parentElement.replaceChildren(
		...formatWordParts("seat.withPortrait", {
			name: selectElements(SEAT_NAME, seat),
			portrait,
		}),
	);
}

// Each word occupies a single span so the name can wrap only at spaces.
export function paintSeatNameWords(page, element, text) {
	element.textContent = "";
	text.split(" ").forEach((word, i) => {
		if (i) element.appendChild(page.createTextNode(" "));
		const wordElement = page.createElement("span");
		wordElement.className = "name-word";
		wordElement.textContent = word;
		element.appendChild(wordElement);
	});
}

export function paintWrappedNameWords(
	page,
	selectElements,
	textNode = Node.TEXT_NODE,
) {
	for (const element of selectElements(".who b, .draw b, .name")) {
		for (const node of Array.prototype.slice.call(element.childNodes)) {
			if (node.nodeType !== textNode || !node.textContent.trim()) continue;
			const span = page.createElement("span");
			paintSeatNameWords(page, span, node.textContent.trim());
			element.replaceChild(span, node);
		}
	}
}

export function paintSeatScore({
	page,
	element,
	scores,
	fields,
	words: { formatWord, formatWordParts },
}) {
	const pairs = scores.map(({ label, value }) => {
		const figure = page.createElement("b");
		figure.className = "figure";
		figure.textContent = value;
		const pair = page.createElement("span");
		pair.className = "score-pair";
		pair.append(
			...formatWordParts(
				label,
				{
					...fields,
					step: figure,
					count: figure,
					result: formatWord("score.right"),
				},
				value,
			),
		);
		return pair;
	});
	const parts = pairs.reduce((first, next) => {
		const between = page.createElement("span");
		between.className = "visually-hidden";
		between.textContent = formatWord("question.mark");
		return formatWordParts("score.list", { first, between, next });
	});
	element.replaceChildren(...[parts].flat());
}
