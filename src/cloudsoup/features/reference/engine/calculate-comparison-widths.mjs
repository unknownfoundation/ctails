// Extra space first fills each column to its preferred width, then goes to every column equally.
export const calculateComparisonWidths = (columns, room) => {
	const minimum = columns.reduce((width, column) => width + column.minimum, 0);
	const preferred = columns.reduce(
		(width, column) => width + column.preferred,
		0,
	);
	if (room <= minimum) return columns.map((column) => column.minimum);
	const ratio =
		preferred > minimum
			? Math.min(1, (room - minimum) / (preferred - minimum))
			: 1;
	const extra = Math.max(0, room - preferred) / columns.length;
	return columns.map(
		(column) =>
			column.minimum + (column.preferred - column.minimum) * ratio + extra,
	);
};
