import {
	HAND,
	HAND_OPEN_ATTRIBUTE,
	HAND_SCROLL_ATTRIBUTE,
	SEAT,
} from "../consts/table-markup.mjs";

export const isHandScrollable = (hand) =>
	hand.hasAttribute(HAND_SCROLL_ATTRIBUTE);

export const readHandOffset = (hand) => hand.scrollLeft;

export const isHandDragCaptured = (hand, pointer) =>
	hand.hasPointerCapture(pointer);

export const writeHandDragCapture = (hand, pointer) => {
	hand.setPointerCapture(pointer);
	hand.setAttribute("data-hand-drag", "");
};

export const scrollHandTo = (hand, offset) => {
	hand.scrollLeft = offset;
};

export const bindHandRailEvents = (hand, { press, move, release }) => {
	hand.addEventListener("pointerdown", press);
	hand.addEventListener("pointermove", move);
	const onHandDragEnd = () => {
		release();
		hand.removeAttribute("data-hand-drag");
	};
	hand.addEventListener("pointerup", onHandDragEnd);
	hand.addEventListener("pointercancel", onHandDragEnd);
	hand.addEventListener("lostpointercapture", onHandDragEnd);
	hand.addEventListener("dragstart", (event) => {
		if (isHandScrollable(hand)) event.preventDefault();
	});
};

export const bindTableHands = (seats, findElement, bindHand) => {
	for (const seat of seats) bindHand(findElement(HAND, seat));
};

export const readHandRail = (button, findElement) => {
	const seat = button.closest(SEAT);
	return {
		seat,
		hand: findElement(HAND, seat),
		open: seat.hasAttribute(HAND_OPEN_ATTRIBUTE),
	};
};
