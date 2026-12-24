import {
	CARD,
	HAND,
	HAND_CARD_ITEM,
	HAND_TOGGLE,
	PLACE_MARK,
	PLACE_WORD,
	PORTRAIT_IMAGE,
	SCORE_LINE,
	SEAT,
	SEAT_NAME,
} from "../consts/table-markup.mjs";

/** @returns {{seat: Element | null, count: number} | undefined} */
export function paintSettledHandArrival(
	table,
	id,
	escapeSelector = globalThis.CSS?.escape,
) {
	const row = table.querySelector(
		`.hand li[data-arriving][data-card="${escapeSelector(id)}"]`,
	);
	if (row) {
		row.removeAttribute("data-arriving");
		return {
			seat: row.closest(SEAT),
			count: row.parentElement.querySelectorAll("li:not([data-arriving])")
				.length,
		};
	}
}

export function buildHandCard({ page, existing, id, tilt }) {
	const row = existing ?? page.createElement("li");
	row.removeAttribute("class");
	row.dataset.card = row.dataset.recordId = id;
	row.style.setProperty("--laid-share", tilt);
	return row;
}

export function paintHandCardAction({
	page,
	row,
	findElement,
	action,
	formatCardName,
}) {
	const button = page.createElement("button");
	button.type = "button";
	button.className = "pick";
	button.disabled = !action;
	if (action) button.dataset.move = JSON.stringify(action);
	const card = findElement(CARD, row);
	const label = formatCardName(card);
	const effect = card.getAttribute("aria-description");
	if (effect) button.setAttribute("aria-description", effect);
	button.setAttribute("aria-label", label);
	button.append(row.firstElementChild);
	row.append(button);
}

export function paintPlayableCard(row, findElement) {
	findElement(CARD, row).dataset.playable = "";
}

export function paintSeatIdentity({
	seat,
	selectElements,
	names,
	animals,
	nameSeat,
	signals,
}) {
	selectElements(SEAT_NAME, seat).forEach((label, index) => {
		if (names[index]) nameSeat(label, names[index]);
	});
	selectElements(PORTRAIT_IMAGE, seat).forEach((image, index) => {
		if (animals[index]) image.src = `../shared/animals/${animals[index]}.svg`;
	});
	seat.classList.toggle("is-turn", signals.turn);
	seat.classList.toggle("is-asked", signals.asked);
}

export function paintSeatPlace(
	seat,
	findElement,
	{ hidden, label, place: rank, first },
) {
	const place = findElement(PLACE_WORD, seat);
	const placeMark = findElement(PLACE_MARK, seat);
	place.hidden = placeMark.hidden = hidden;
	place.textContent = label;
	placeMark.textContent = rank;
	placeMark.classList.toggle("first", first);
}

export const readSeatScore = (seat, findElement) =>
	findElement(SCORE_LINE, seat);

export function paintAnswerCounts(
	seat,
	findElement,
	{ shown, spoken, right, missed },
) {
	const counts = findElement(".answer-counts", seat);
	counts.textContent = shown;
	counts.setAttribute("aria-label", spoken);
	counts.dataset.right = right;
	counts.dataset.missed = missed;
}

export function paintRungProgress({ bar, shown, value, target }) {
	bar.hidden = !shown;
	if (shown) {
		const progress = bar.querySelector("progress");
		progress.max = target;
		progress.value = value;
	}
}

export const readRungBar = (seat, findElement) =>
	findElement(".rung-bar", seat);

export function paintHandCount(seat, findElement, label) {
	findElement(".hand-count", seat).textContent = label;
}

export function paintSeatHand({
	seat,
	findElement,
	selectElements,
	handState: { ids, hidden, renderCard },
}) {
	const hand = findElement(HAND, seat);
	const scroll = hand.scrollLeft;
	const standing = new Map(
		selectElements(HAND_CARD_ITEM, hand).map((row) => [row.dataset.card, row]),
	);
	const cards = ids.map((id, index) => {
		const { row, arriving } = renderCard(id, standing.get(id));
		row.toggleAttribute("data-arriving", arriving);
		row.style.setProperty("--index", index);
		return row;
	});
	// A card that stays in place keeps its running transition.
	for (const row of [...hand.children]) if (!cards.includes(row)) row.remove();
	cards.forEach((row, index) => {
		if (hand.children[index] !== row)
			hand.insertBefore(row, hand.children[index] ?? null);
	});
	hand.scrollLeft = scroll;
	hand.hidden = hidden;
	return hand;
}

export function paintHandAccess({
	seat,
	hand,
	findElement,
	access: { reset, inert, label },
}) {
	if (reset) {
		seat.removeAttribute("data-hand-open");
		findElement(HAND_TOGGLE, seat).setAttribute("aria-expanded", "false");
	}
	hand.inert = inert;
	hand.setAttribute("aria-label", label);
}

export function paintCollectAim(seat, findElement, aim) {
	const element = findElement(".collect-aim", seat);
	if (aim) element.innerHTML = aim();
	element.hidden = !aim;
}
