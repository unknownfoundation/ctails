// Substitute only slots in the template. A query can itself contain braces or replacement syntax.
const formatSlots = (template, slots) =>
	template.replace(/\{(\w+)\}/g, (marker, key) => slots[key] ?? marker);

export function buildSearchAnnouncement({
	words,
	query,
	cardCount,
	retirements,
}) {
	const names = retirements.flatMap(({ name }) =>
		name === undefined ? [] : [name],
	);
	if (cardCount) {
		const total = cardCount + retirements.length;
		const found = formatSlots(words.found, { n: total, q: query });
		return { found, announcement: [found, ...names].join(" "), empty: null };
	}
	if (names.length)
		return { found: "", announcement: names.join(" "), empty: null };
	const empty = formatSlots(words.empty, { word: query });
	return { found: "", announcement: `${words.emptyHead} ${empty}`, empty };
}
