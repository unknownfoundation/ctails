import {
	CARD,
	HAND,
	HAND_CARD_ITEM,
	HAND_TOGGLE,
	PLACE_MEDAL,
	PLACE_WORD,
	PORTRAIT_IMAGE,
	SCORE_LINE,
	SEAT,
	SEAT_NAME,
} from "../consts/table-markup.mjs";

export function settleHandArrival(
	table,
	id,
	escapeSelector = globalThis.CSS?.escape,
) {
	const row = table.querySelector(
		'.hand li[data-arriving][data-card="' + escapeSelector(id) + '"]',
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

export function prepareHandCard(page, existing, id, tilt) {
	const row = existing ?? page.createElement("li");
	row.removeAttribute("class");
	row.dataset.card = row.dataset.recordId = id;
	row.style.setProperty("--laid-share", tilt);
	return row;
}

export function paintHandCardAction(page, row, $, action, cardName) {
	const button = page.createElement("button");
	button.type = "button";
	button.className = "pick";
	button.disabled = !action;
	if (action) button.dataset.move = JSON.stringify(action);
	const card = $(CARD, row);
	const label = cardName(card);
	const effect = card.getAttribute("aria-description");
	if (effect) button.setAttribute("aria-description", effect);
	button.setAttribute("aria-label", label);
	button.append(row.firstElementChild);
	row.append(button);
}

export function markPlayableCard(row, $) {
	$(CARD, row).dataset.playable = "";
}

export function paintSeatIdentity(seat, $$, names, animals, nameSeat, signals) {
	$$(SEAT_NAME, seat).forEach((label, index) => {
		if (names[index]) nameSeat(label, names[index]);
	});
	$$(PORTRAIT_IMAGE, seat).forEach((image, index) => {
		if (animals[index])
			image.src = "../shared/animals/" + animals[index] + ".svg";
	});
	seat.classList.toggle("is-turn", signals.turn);
	seat.classList.toggle("is-asked", signals.asked);
}

export function paintSeatPlace(seat, $, { hidden, label, place: rank, first }) {
	const place = $(PLACE_WORD, seat);
	const medal = $(PLACE_MEDAL, seat);
	place.hidden = medal.hidden = hidden;
	place.textContent = label;
	medal.textContent = rank;
	medal.classList.toggle("first", first);
}

export const readSeatScore = (seat, $) => $(SCORE_LINE, seat);

export function paintAnswerCounts(seat, $, { shown, spoken, right, missed }) {
	const counts = $(".answer-counts", seat);
	counts.textContent = shown;
	counts.setAttribute("aria-label", spoken);
	counts.dataset.right = right;
	counts.dataset.missed = missed;
}

export function drawRungBar(bar, shown, value, target) {
	bar.hidden = !shown;
	if (shown) {
		const progress = bar.querySelector("progress");
		progress.max = target;
		progress.value = value;
	}
}

export const readRungBar = (seat, $) => $(".rung-bar", seat);

export function paintHandCount(seat, $, label) {
	$(".hand-count", seat).textContent = label;
}

export function paintSeatHand(seat, $, $$, { ids, hidden, renderCard }) {
	const hand = $(HAND, seat);
	const scroll = hand.scrollLeft;
	const standing = new Map(
		$$(HAND_CARD_ITEM, hand).map((row) => [row.dataset.card, row]),
	);
	const cards = ids.map((id, index) => {
		const { row, arriving } = renderCard(id, standing.get(id));
		row.toggleAttribute("data-arriving", arriving);
		row.style.setProperty("--i", index);
		return row;
	});
	// A card that stays in place keeps its running transition.
	for (const row of [...hand.children]) if (!cards.includes(row)) row.remove();
	cards.forEach((row, index) => {
		if (hand.children[index] !== row)
			hand.insertBefore(row, hand.children[index] ?? null);
	});
	hand.style.setProperty("--n", cards.length);
	hand.scrollLeft = scroll;
	hand.hidden = hidden;
	return hand;
}

export function paintHandAccess(seat, hand, $, { reset, inert, label }) {
	if (reset) {
		seat.removeAttribute("data-hand-open");
		$(HAND_TOGGLE, seat).setAttribute("aria-expanded", "false");
	}
	hand.inert = inert;
	hand.setAttribute("aria-label", label);
}

export function paintCollectAim(seat, $, aim) {
	const element = $(".collect-aim", seat);
	if (aim) element.innerHTML = aim();
	element.hidden = !aim;
}
