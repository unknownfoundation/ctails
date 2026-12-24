// Read the untransformed marks after the table has set each hand's card width.
// The extra pixel covers the two rounded measurements of a mark's right edge.
import {
	CARD_CORNER,
	SERVICE_CAPTION_SELECTOR,
	SERVICE_CAPTION_VALUE,
} from "../../../consts/page-markup.mjs";
import { PLATE } from "../consts/table-markup.mjs";

const readCardMarkBoxes = (card) => {
	const visible = [
		...card.querySelectorAll(`${CARD_CORNER},${SERVICE_CAPTION_SELECTOR}`),
	].filter((mark) => mark.offsetWidth);
	return visible.map((mark) => {
		const {
			offsetLeft: x,
			offsetTop: y,
			offsetWidth,
			offsetHeight: height,
		} = mark;
		return {
			x,
			y,
			width: offsetWidth + 1,
			height,
			isCaption: mark.dataset.caption === SERVICE_CAPTION_VALUE,
		};
	});
};

export const readSeatMeasurements = (seats, hands) => {
	const plateHeights = seats.map(
		(seat) => seat.querySelector(PLATE).getBoundingClientRect().height,
	);
	const marks = hands.map((hand) => hand.map(readCardMarkBoxes));
	return { plateHeights, marks };
};
