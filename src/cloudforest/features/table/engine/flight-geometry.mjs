// Flights join centres.

export const calculateFlightDisplacement = (from, to) => {
	return {
		x: from.left + from.width / 2 - (to.left + to.width / 2),
		y: from.top + from.height / 2 - (to.top + to.height / 2),
		scale: from.width / (to.width || 1),
	};
};
