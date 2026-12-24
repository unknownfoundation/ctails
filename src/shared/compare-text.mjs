// Compare identifiers in the language-independent order used by Array.sort.
export const compareText = (left, right) => {
	if (left < right) {
		return -1;
	}
	if (left > right) {
		return 1;
	}
	return 0;
};
