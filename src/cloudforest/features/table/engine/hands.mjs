// Hand zones preserve receipt order for play, scoring and the deal animation.
export const formatHandZone = (seat) => "hand:" + seat;

export function listSeatsFromStarter(seats, starter) {
	const first = seats.indexOf(starter);
	return [...seats.slice(first), ...seats.slice(0, first)];
}

export function findClockwiseSeat(
	table,
	seat,
	offset = table.rules.shared.starterAdvance,
) {
	const index = table.seats.findIndex((row) => row.id === seat);
	return table.seats[(index + offset) % table.seats.length].id;
}
