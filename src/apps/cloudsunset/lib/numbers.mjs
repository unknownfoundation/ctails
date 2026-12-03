// The numbers the page writes into its custom properties: a value rounded to its digits (half to even, on the value as
// it is held), written with its point (0.0, 1.0); a share held between 0 and 1, whose two ends are written whole (0, 1).

// the digits past the rounded ones that are read to find a value standing exactly halfway
const TIE_DIGITS = 25;
const HALF = '5' + '0'.repeat(TIE_DIGITS - 1);

function rounded(value, digits) {
  const near = Number(value.toFixed(digits));
  const exact = value.toFixed(digits + TIE_DIGITS);
  if (!exact.endsWith(HALF)) return near;
  const kept = exact.slice(0, exact.length - TIE_DIGITS);
  return Number(kept.at(-1)) % 2 ? near : Number(kept);
}

// a rounded value as the page writes it: always with its point
function written(value, digits) {
  const r = rounded(value, digits);
  return Number.isInteger(r) ? `${r}.0` : String(r);
}

// a share held between 0 and 1: an end it reaches or passes is written whole
function share(value, digits) {
  if (value <= 0) return '0';
  if (value >= 1) return '1';
  return written(value, digits);
}

export { share, written };
