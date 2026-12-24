// The numbers the page writes into its custom properties: a value rounded to its digits (half to even, on the value as
// it is held), written with its point (0.0, 1.0); a share held between 0 and 1, whose two ends are written whole (0, 1).

// the digits past the rounded ones that are read to find a value standing exactly halfway
const TIE_DIGITS = 25;

const HALF = `5${"0".repeat(TIE_DIGITS - 1)}`;

const calculateHalfEvenRounding = (value, digits) => {
	const nearestRounded = Number(value.toFixed(digits));
	const extendedPrecision = value.toFixed(digits + TIE_DIGITS);
	if (!extendedPrecision.endsWith(HALF)) return nearestRounded;
	const retainedDigits = extendedPrecision.slice(
		0,
		extendedPrecision.length - TIE_DIGITS,
	);
	return Number(retainedDigits.at(-1)) % 2
		? nearestRounded
		: Number(retainedDigits);
};

// a rounded value as the page writes it: always with its point
const formatRoundedNumber = (value, digits) => {
	const roundedValue = calculateHalfEvenRounding(value, digits);
	return Number.isInteger(roundedValue)
		? `${roundedValue}.0`
		: String(roundedValue);
};

// a share held between 0 and 1: an end it reaches or passes is written whole
const formatShare = (value, digits) => {
	if (value <= 0) return "0";
	if (value >= 1) return "1";
	return formatRoundedNumber(value, digits);
};

export { formatShare, formatRoundedNumber };
