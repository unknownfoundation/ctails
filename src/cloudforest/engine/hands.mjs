// Hand zones preserve receipt order for play, scoring and the deal animation.
export const handZone = (seat) => "hand:" + seat;

export function orderSeatsFromStarter(seats, starter) {
	const first = seats.indexOf(starter);
	return [...seats.slice(first), ...seats.slice(0, first)];
}

export function clockwiseSeat(
	table,
	seat,
	offset = table.rules.shared.starterAdvance,
) {
	const index = table.seats.findIndex((row) => row.id === seat);
	return table.seats[(index + offset) % table.seats.length].id;
}
