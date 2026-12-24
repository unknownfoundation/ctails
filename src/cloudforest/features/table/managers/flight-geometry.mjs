// Flights join centres.

export function delta(a, b) {
	return {
		x: a.left + a.width / 2 - (b.left + b.width / 2),
		y: a.top + a.height / 2 - (b.top + b.height / 2),
		s: a.width / (b.width || 1),
	};
}
