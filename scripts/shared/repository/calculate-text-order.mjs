// Keep repository order independent of the host locale.
export const calculateTextOrder = (left, right) => {
	const first = String(left);
	const second = String(right);

	if (first < second) return -1;
	if (first > second) return 1;

	return 0;
};
