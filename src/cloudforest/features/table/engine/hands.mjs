// Hand zones preserve receipt order for play, scoring and the deal animation.

export const formatHandZone = (seat) => `hand:${seat}`;

export const listSeatsFromStarter = (seats, starter) => {
	const first = seats.indexOf(starter);
	return [...seats.slice(first), ...seats.slice(0, first)];
};

export const listFinishingOrder = (tablePosition) => {
	const seats = tablePosition.seats.map(({ id }) => id);
	const lastCard = tablePosition.lastCard;
	return listSeatsFromStarter(
		lastCard?.direction === -1 ? seats.toReversed() : seats,
		lastCard ? tablePosition.turnSeat : tablePosition.starter,
	);
};

export const findClockwiseSeat = (
	tablePosition,
	seat,
	offset = tablePosition.rules.shared.turnStep,
) => {
	const index = tablePosition.seats.findIndex((row) => row.id === seat);
	return tablePosition.seats[(index + offset) % tablePosition.seats.length].id;
};
