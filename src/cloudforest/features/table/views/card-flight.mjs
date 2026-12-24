import { OPENING_DEAL, SEAT_IS_TURN } from "../consts/table-markup.mjs";

export function attachDealFlight(table, flight, face, id) {
	const clone = face.cloneNode(true);
	flight.dataset.card = id;
	flight.inert = true;
	flight.setAttribute("aria-hidden", "true");
	flight.append(clone);
	table.append(flight);
	return clone;
}

export function paintDealWidth(flight, width, face) {
	flight.style.setProperty("--flight-width", width + "px");
	if (face.closest?.(SEAT_IS_TURN)) flight.dataset.toTurn = "";
}

export function paintTableMotion(table, moving) {
	if (moving) table.setAttribute("data-moving", "");
	else {
		table.removeAttribute("data-moving");
		table.removeAttribute("data-rebuilding");
	}
}

export function paintDeckArrowState(table, $, shown, bobs) {
	const arrow = $(".deck-arrow", table);
	arrow.hidden = !shown;
	arrow.toggleAttribute("data-bobs", bobs());
}

export function mountShuffle(table, deck, stage) {
	deck.after(stage);
	table.setAttribute("data-rebuilding", "");
}

export function mountShuffleFace(stage, layer, id, playElement, drawFace) {
	layer.setAttribute("aria-hidden", "true");
	layer.dataset.card = id;
	const face = playElement("span", "shuffle-face");
	drawFace(face);
	layer.append(face);
	stage.prepend(layer);
	return face;
}

export const readDeckBadge = (deck) => deck.querySelector(".deck-left");

export function removeShuffle(table, deck, layers, stage) {
	for (const layer of layers) layer.remove();
	stage?.remove();
	deck
		.getAnimations()
		.filter((animation) =>
			animation.effect.getKeyframes().some((frame) => frame.visibility),
		)
		.forEach((animation) => {
			animation.cancel();
		});
	table.removeAttribute("data-rebuilding");
}

export function paintPileFlight(face, moving) {
	if (moving) face.classList.add("in-flight");
	else face.classList.remove("in-flight");
}

export function mountPileFlight(pile, face, id, drawFace) {
	face.dataset.card = id;
	drawFace(face);
	pile.append(face);
}

export const removeFlight = (flight) => flight.remove();

export const beginOpeningDeal = (table) =>
	table.removeAttribute("data-before-deal");

export const finishOpeningDeal = (table) => table.removeAttribute(OPENING_DEAL);

export function showDrawingCard({ face, slot }) {
	if (slot.scrollWidth > slot.clientWidth)
		face.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
}

export function paintDealPosition(flight, { height, left, top }) {
	flight.style.setProperty("--flight-height", height + "px");
	flight.style.setProperty("--flight-x", left + "px");
	flight.style.setProperty("--flight-y", top + "px");
}
