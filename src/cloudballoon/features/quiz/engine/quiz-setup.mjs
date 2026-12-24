// A smaller pool limits the offered length without replacing the visit preference.
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";

export const isQuizLengthAvailable = (size, total, rules) => {
	return !(size > total) && rules.length.includes(size);
};

export const calculateDurationMilliseconds = (seconds, rules) => {
	if (!rules.time.options.includes(seconds))
		throw new Error(`Unavailable question time ${seconds}`);
	return seconds * MILLISECONDS_PER_SECOND;
};

export const buildClockSetup = ({ total, rules, seconds, preference }) => {
	const length =
		rules.length.findLast((size) => size <= Math.min(total, preference)) ??
		Math.min(total, rules.length[0]);
	return {
		length,
		seconds,
		durationMs: calculateDurationMilliseconds(seconds, rules),
	};
};

export const buildQuizPreference = (rules, requested = rules.length[0]) => {
	const length = rules.length.reduce((nearest, size) =>
		Math.abs(size - requested) < Math.abs(nearest - requested) ? size : nearest,
	);
	return { length, seconds: rules.time.chosen };
};

export const selectQuizLength = ({ preference, total, length, rules }) => {
	if (!isQuizLengthAvailable(length, total, rules))
		throw new Error(`Unavailable length ${length}`);
	return { ...preference, length };
};
