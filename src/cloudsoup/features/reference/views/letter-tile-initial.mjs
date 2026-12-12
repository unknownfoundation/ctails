// The letter tile uses the first character after the maker's prefix.
export const resolveLetterTileInitial = (name) =>
	String(name)
		.replace(/^(Amazon|AWS)\s+/, "")
		.charAt(0)
		.toUpperCase();
