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

export const readTurnSeat = (table, $, seats) =>
	$(SEAT_IS_TURN, table) || seats[0];

export function paintSeatPosition(seat, place, hidden) {
	seat.dataset.at = place;
	seat.hidden = hidden;
}

export function paintTableCentre(table, $, { deck, pile, timer }) {
	const heap = $(HEAP, table);
	$(DECK_STACK, heap).hidden = !deck;
	const paintedPile = $(PILE, heap);
	if (paintedPile) paintedPile.hidden = !pile;
	$(TABLE_TIMER, heap).hidden = !timer;
	heap.hidden = !deck && !pile && !timer;
}

export function toggleHandRail(button, $) {
	const seat = button.closest(SEAT);
	const open = seat.toggleAttribute("data-hand-open");
	button.setAttribute("aria-expanded", String(open));
	return $(HAND, seat);
}

export const readSeatName = (seat, $) => $(SEAT_NAME, seat).textContent;

export function paintPortraitLabel(seat, $, $$, label, wordParts) {
	const portrait = $(SEAT_ANIMAL_NAME, seat);
	portrait.textContent = label;
	portrait.parentElement.replaceChildren(
		...wordParts("seat.withPortrait", { name: $$(SEAT_NAME, seat), portrait }),
	);
}

// Each word occupies a single span so the name can wrap only at spaces.
export function drawSeatName(page, el, text) {
	el.textContent = "";
	text.split(" ").forEach((word, i) => {
		if (i) el.appendChild(page.createTextNode(" "));
		const w = page.createElement("span");
		w.className = "w";
		w.textContent = word;
		el.appendChild(w);
	});
}

export function drawWrappedNames(page, $$, textNode = Node.TEXT_NODE) {
	$$(".who b, .draw b, .nm").forEach((el) => {
		Array.prototype.slice.call(el.childNodes).forEach((node) => {
			if (node.nodeType !== textNode || !node.textContent.trim()) return;
			const span = page.createElement("span");
			drawSeatName(page, span, node.textContent.trim());
			el.replaceChild(span, node);
		});
	});
}

export function paintSeatScore(page, el, scores, fields, { word, wordParts }) {
	const pairs = scores.map(({ label, value }) => {
		const figure = page.createElement("b");
		figure.className = "fig";
		figure.textContent = value;
		const pair = page.createElement("span");
		pair.className = "sc";
		pair.append(
			...wordParts(
				label,
				{ ...fields, step: figure, count: figure, result: word("score.right") },
				value,
			),
		);
		return pair;
	});
	const parts = pairs.reduce((first, next) => {
		const between = page.createElement("span");
		between.className = "visually-hidden";
		between.textContent = word("question.mark");
		return wordParts("score.list", { first, between, next });
	});
	el.replaceChildren(...[parts].flat());
}
