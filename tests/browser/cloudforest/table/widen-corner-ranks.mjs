export const widenCornerRanks = (rank) => {
	for (const card of document.querySelectorAll(
		".hand li:not(.gone,.drawn) .card",
	)) {
		const value =
			card.querySelector(".effect-figure") ?? card.querySelector(".rank");
		if (value && getComputedStyle(value).clipPath === "none")
			value.textContent = rank;
	}
	// Give the painter the new rank width before reading which parts of it are in reach.
	window.dispatchEvent(new Event("resize"));
};
