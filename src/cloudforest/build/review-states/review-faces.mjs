// Selected review faces keep the authored position reproducible.
export function selectReviewFaces(forest, configuredFaces) {
	return {
		...configuredFaces,
		clue: findLongestFace(forest, (page) => page.prompt.clue),
		explanation: findLongestFace(forest, (page) => page.explanation),
	};
}

// Long text faces exercise the printed card at its largest authored content.
function findLongestFace(forest, text) {
	let longest = { id: null, length: 0 };
	for (const { id } of forest.cards) {
		const length = [...(text(forest.pages[id]) ?? "")].length;
		if (length > longest.length) longest = { id, length };
	}
	if (longest.id === null)
		throw new Error("The Forest deck has no text for a longest-face review");
	return longest.id;
}
