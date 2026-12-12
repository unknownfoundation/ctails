// The countdown's current signal is the nearest time it has reached.
export const signalAt = (left, ats) => ats.find((at) => left <= at);
