// The finder compares a normalized query with the names printed on the register.
export const foldSearchCase = (text) => text.toLowerCase();

export function matchSearch(raw, names) {
	const query = foldSearchCase(raw.trim());
	const matches = names.map((name) => !query || name.includes(query));
	return { query, matches, count: matches.filter(Boolean).length };
}
