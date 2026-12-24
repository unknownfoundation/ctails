// Substitute only slots in the template. A query can itself contain braces or replacement syntax.
import { formatWordSlots } from "../../../../shared/words/format-word.mjs";

export const buildSearchAnnouncement = ({
	words,
	query,
	cardCount,
	retirements,
}) => {
	const names = retirements.map(({ name }) => name);
	if (cardCount) {
		const total = cardCount + retirements.length;
		const found = formatWordSlots(words.found, { n: total, q: query });
		return { found, announcement: [found, ...names].join(" "), empty: null };
	}
	if (names.length)
		return { found: "", announcement: names.join(" "), empty: null };
	const empty = formatWordSlots(words.empty, { word: query });
	return { found: "", announcement: `${words.emptyHead} ${empty}`, empty };
};
