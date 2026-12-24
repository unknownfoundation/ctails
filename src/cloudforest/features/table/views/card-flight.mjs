// Flight drawings stay outside the focus order and preserve the original card in its hand.
import {
	OPENING_DEAL,
	SEAT_IS_TURN,
	DECK_ARROW_CLASS,
} from "../consts/table-markup.mjs";

export const paintDealFlight = ({ table, flight, face, id }) => {
	const clone = face.cloneNode(true);
	flight.dataset.card = id;
	flight.inert = true;
	flight.setAttribute("aria-hidden", "true");
	flight.append(clone);
	table.append(flight);
	return clone;
};

export const paintDealWidth = (flight, width, face) => {
	flight.style.setProperty("--flight-width", `${width}px`);
	if (face.closest(SEAT_IS_TURN)) flight.dataset.toTurn = "";
};

export const paintTableMotion = (table, moving) => {
	if (moving) table.setAttribute("data-moving", "");
	else {
		table.removeAttribute("data-moving");
		table.removeAttribute("data-rebuilding");
	}
};

export const paintDeckArrowState = (table, findElement, shown) => {
	const arrow = findElement(`.${DECK_ARROW_CLASS}`, table);
	arrow.hidden = !shown;
	arrow.toggleAttribute("data-bobs", shown);
};

export const paintShuffleStage = (table, deck, stage) => {
	deck.after(stage);
	table.setAttribute("data-rebuilding", "");
};

export const paintShuffleFace = ({
	stage,
	layer,
	id,
	buildTableElement,
	drawFace,
}) => {
	layer.setAttribute("aria-hidden", "true");
	layer.dataset.card = id;
	const face = buildTableElement("span", "shuffle-face");
	drawFace(face);
	layer.append(face);
	stage.prepend(layer);
	return face;
};

export const paintShuffleRemoval = ({ table, deck, layers, stage }) => {
	for (const layer of layers) layer.remove();
	stage.remove();
	for (const animation of deck
		.getAnimations()
		.filter((candidateAnimation) =>
			candidateAnimation.effect
				.getKeyframes()
				.some((frame) => frame.visibility),
		)) {
		animation.cancel();
	}
	table.removeAttribute("data-rebuilding");
};

export const paintPileFlight = (face, moving) => {
	if (moving) face.classList.add("in-flight");
	else face.classList.remove("in-flight");
};

export const paintMountedPileFlight = ({ pile, face, id, drawFace }) => {
	face.dataset.card = id;
	drawFace(face);
	pile.append(face);
};

export const paintFlightRemoval = (flight) => flight.remove();

export const paintOpeningDealStart = (table) =>
	table.removeAttribute("data-before-deal");

export const paintOpeningDealEnd = (table) =>
	table.removeAttribute(OPENING_DEAL);

export const paintDealPosition = (flight, { height, left, top }) => {
	flight.style.setProperty("--flight-height", `${height}px`);
	flight.style.setProperty("--flight-x", `${left}px`);
	flight.style.setProperty("--flight-y", `${top}px`);
};
