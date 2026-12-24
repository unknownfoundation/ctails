export const isHandScrollable = (hand) => hand.hasAttribute("data-hand-scroll");

export const readHandOffset = (hand) => hand.scrollLeft;

export const isHandDragCaptured = (hand, pointer) =>
	hand.hasPointerCapture(pointer);

export const readHandDragFontSize = (root) =>
	parseFloat(getComputedStyle(root).fontSize);

export function startHandDrag(hand, pointer) {
	hand.setPointerCapture(pointer);
	hand.setAttribute("data-hand-drag", "");
}

export function scrollHandTo(hand, offset) {
	hand.scrollLeft = offset;
}

export function bindHandRailEvents(hand, { press, move, release }) {
	hand.addEventListener("pointerdown", press);
	hand.addEventListener("pointermove", move);
	const stopHandDrag = () => {
		release();
		hand.removeAttribute("data-hand-drag");
	};
	hand.addEventListener("pointerup", stopHandDrag);
	hand.addEventListener("pointercancel", stopHandDrag);
	hand.addEventListener("lostpointercapture", stopHandDrag);
	hand.addEventListener("dragstart", (event) => {
		if (isHandScrollable(hand)) event.preventDefault();
	});
}
