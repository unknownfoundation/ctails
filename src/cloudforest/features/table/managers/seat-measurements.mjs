// Read the untransformed marks after the table has set each hand's card width.
// The extra pixel covers the two rounded measurements of a mark's right edge.
import { PLATE } from "../../../consts/table-markup.mjs";
export function measureSeats(seats, hands) {
	const plateHeights = seats.map(
		(seat) => seat.querySelector(PLATE).getBoundingClientRect().height,
	);
	const marks = hands.map((hand) =>
		hand.map((card) =>
			[...card.querySelectorAll('.corner,[data-caption="service"]')]
				.filter((mark) => mark.offsetWidth)
				.map((mark) => ({
					x: mark.offsetLeft,
					y: mark.offsetTop,
					width: mark.offsetWidth + 1,
					height: mark.offsetHeight,
					isCaption: mark.dataset.caption === "service",
				})),
		),
	);
	return { plateHeights, marks };
}
