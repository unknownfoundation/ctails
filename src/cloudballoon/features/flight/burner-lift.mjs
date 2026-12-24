// The temporary lift grows with repeated burns and ends at the visible edge.
export const calculateFallShare = (height, maximumShare) => {
	return Math.min(Math.max(height, 1), maximumShare);
};

export const calculateBurnLift = ({ from, height, step, streak, growth }) => {
	return from + height * step * (1 + streak * growth);
};

export const isAboveVisibleEdge = (bottom, edge) => {
	return bottom < Math.max(0, edge);
};
