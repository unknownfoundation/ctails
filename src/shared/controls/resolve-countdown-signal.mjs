// The countdown's current signal is the nearest time it has reached.
export const resolveCountdownSignal = (left, thresholds) =>
	thresholds.find((at) => left <= at);
