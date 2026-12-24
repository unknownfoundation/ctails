import { formatPortraitAddress } from "../../../shared/format-portrait-address.mjs";
import {
	ANSWER_COUNTS_CLASS,
	CARD,
	COLLECT_AIM_CLASS,
	HAND,
	HAND_CARD_ITEM,
	HAND_COUNT_CLASS,
	HAND_OPEN_ATTRIBUTE,
	HAND_TOGGLE,
	PICK_CLASS,
	PLACE_MARK,
	PLACE_WORD,
	PORTRAIT_IMAGE,
	SEAT,
	SEAT_NAME,
} from "../consts/table-markup.mjs";

/** @returns {{seat: Element | null, count: number} | undefined} */
export const paintSettledHandArrival = (table, id) => {
	const row = table.querySelector(
		`.hand li[data-arriving][data-card="${globalThis.CSS.escape(id)}"]`,
	);
	if (row) {
		row.removeAttribute("data-arriving");
		return {
			seat: row.closest(SEAT),
			count: row.parentElement.querySelectorAll("li:not([data-arriving])")
				.length,
		};
	}
};

export const paintHandCard = ({ row, id, tilt }) => {
	row.removeAttribute("class");
	row.dataset.card = row.dataset.recordId = id;
	row.style.setProperty("--laid-share", tilt);
};

export const paintHandCardAction = ({
	page,
	row,
	findElement,
	action,
	formatCardName,
}) => {
	const button = page.createElement("button");
	button.type = "button";
	button.className = PICK_CLASS;
	button.disabled = !action;
	if (action) button.dataset.move = JSON.stringify(action);
	const card = findElement(CARD, row);
	const label = formatCardName(card);
	const effect = card.getAttribute("aria-description");
	if (effect) button.setAttribute("aria-description", effect);
	button.setAttribute("aria-label", label);
	button.append(row.firstElementChild);
	row.append(button);
};

export const paintPlayableCard = (row, findElement) => {
	findElement(CARD, row).dataset.playable = "";
};

export const paintSeatIdentity = ({
	seat,
	selectElements,
	names,
	animals,
	nameSeat,
	signals,
}) => {
	selectElements(SEAT_NAME, seat).forEach((label, index) => {
		nameSeat(label, names[index]);
	});
	selectElements(PORTRAIT_IMAGE, seat).forEach((image, index) => {
		image.src = formatPortraitAddress(animals[index]);
	});
	seat.classList.toggle("is-turn", signals.turn);
	seat.classList.toggle("is-asked", signals.asked);
};

export const paintSeatPlace = (
	seat,
	findElement,
	{ hidden, label, place: rank, first },
) => {
	const place = findElement(PLACE_WORD, seat);
	const placeMark = findElement(PLACE_MARK, seat);
	place.hidden = placeMark.hidden = hidden;
	place.textContent = label;
	placeMark.textContent = rank;
	placeMark.classList.toggle("first", first);
};

export const paintAnswerCounts = (
	seat,
	findElement,
	{ shown, spoken, right, missed },
) => {
	const counts = findElement(`.${ANSWER_COUNTS_CLASS}`, seat);
	counts.textContent = shown;
	counts.setAttribute("aria-label", spoken);
	counts.dataset.right = right;
	counts.dataset.missed = missed;
};

export const paintRungProgress = ({ bar, shown, value, target }) => {
	bar.hidden = !shown;
	if (shown) {
		const progress = bar.querySelector("progress");
		progress.max = target;
		progress.value = value;
	}
};

export const paintHandCount = (seat, findElement, label) => {
	findElement(`.${HAND_COUNT_CLASS}`, seat).textContent = label;
};

export const paintSeatHand = ({
	seat,
	findElement,
	selectElements,
	handState: { ids, hidden, renderCard },
}) => {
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
			hand.insertBefore(row, hand.children[index]);
	});
	hand.scrollLeft = scroll;
	hand.hidden = hidden;
	return hand;
};

export const paintHandAccess = ({
	seat,
	hand,
	findElement,
	access: { reset, inert, label },
}) => {
	if (reset) {
		seat.removeAttribute(HAND_OPEN_ATTRIBUTE);
		findElement(HAND_TOGGLE, seat).setAttribute("aria-expanded", "false");
	}
	hand.inert = inert;
	hand.setAttribute("aria-label", label);
};

export const paintCollectAim = (seat, findElement, aim) => {
	const element = findElement(`.${COLLECT_AIM_CLASS}`, seat);
	if (aim) element.innerHTML = aim();
	element.hidden = !aim;
};
