// The finder compares a normalized query with the names printed on the register.
export const formatLowerSearchText = (text) => text.toLowerCase();

export function buildSearchMatches(raw, names) {
	const query = formatLowerSearchText(raw.trim());
	const matches = names.map((name) => !query || name.includes(query));
	return { query, matches, count: matches.filter(Boolean).length };
}
