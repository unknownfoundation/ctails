import { formatMonthName } from "../../../src/shared/build/dates.mjs";

export const formatMonthYear = (date, names) => {
	const [year, month] = date.split("-").map(Number);

	return `${formatMonthName(year, month, names)} ${year}`;
};

export const formatDateMonthName = (date, names) => {
	const [year, month] = date.split("-").map(Number);

	return formatMonthName(year, month, names);
};
