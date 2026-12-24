// A fourth place identifies the trailing group after a shared second.
export const calculateEndAwardTiming = (groups, settings, finish) => {
	const sharedSecond =
		groups.length === settings.sharedPlaces &&
		groups[1].seats.length === 2 &&
		groups[2].place === settings.firstPlace + 1 + groups[1].seats.length;
	if (sharedSecond) return settings.sharedSecond;
	if (groups.length > 1) return settings.byPlaces[groups.length];
	return [0, finish - settings.soloWave, finish];
};

export const readAwardBeat = (timing, index) => {
	return (
		timing && { at: timing[index], length: timing[index + 1] - timing[index] }
	);
};
