export function paintSeatMarker({ table, seats, current, isOutlined }) {
	table.toggleAttribute("data-current-seat", isOutlined);
	for (const seat of seats) {
		if (isOutlined && seat === current)
			seat.setAttribute("aria-current", "true");
		else seat.removeAttribute("aria-current");
	}
}

export const readSeatId = (seat) => seat.dataset.seat;
