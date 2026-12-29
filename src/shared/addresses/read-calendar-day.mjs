// The early review script also runs this reader before a page loads its modules.
export const readCalendarDay = (value) => {
	const monthLength = "YYYY-MM".length;
	const dateLength = "YYYY-MM-DD".length;
	if (
		typeof value !== "string" ||
		(value.length !== monthLength && value.length !== dateLength)
	)
		return null;
	const date = value.length === monthLength ? `${value}-01` : value;
	const time = Date.parse(`${date}T00:00:00Z`);
	if (
		!Number.isFinite(time) ||
		new Date(time).toISOString().slice(0, dateLength) !== date
	)
		return null;
	return date;
};
