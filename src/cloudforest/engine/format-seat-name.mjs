// A seat name is limited by characters, including those outside the basic alphabet.
export const formatSeatName = (value, limit) => {
	return [...value.trim()].slice(0, limit).join("");
};
