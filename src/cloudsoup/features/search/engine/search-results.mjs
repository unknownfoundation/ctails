// The part keeps areas in index order and cards in the order the data gives. Move only the area being read to the front.
export const selectSearchResults = (index, currentAreaId, query) => {
	const groups = [];
	let total = 0;
	for (const area of index.areas) {
		const hits = area.cards.filter(
			(card) => card.names.includes(query) || card.definition.includes(query),
		);
		if (!hits.length) continue;
		if (area.id === currentAreaId) groups.unshift({ area, hits });
		else groups.push({ area, hits });
		total += hits.length;
	}
	return {
		groups,
		total,
		uncovered: index.uncovered.filter((entry) => entry.name.includes(query)),
	};
};
