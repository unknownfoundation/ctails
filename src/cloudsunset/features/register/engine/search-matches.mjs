// The finder compares a normalized query with the names printed on the register.

export const buildSearchMatches = (raw, names) => {
	const query = raw.trim().toLowerCase();
	const matches = names.map((name) => !query || name.includes(query));
	return { query, matches, count: matches.filter(Boolean).length };
};
