// The letter tile uses the first character after the maker's prefix.
const serviceNamePrefixPattern = /^(Amazon|AWS)\s+/;
export const resolveLetterTileInitial = (name) =>
	String(name).replace(serviceNamePrefixPattern, "").charAt(0).toUpperCase();
