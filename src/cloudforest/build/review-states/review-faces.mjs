// Selected review faces keep the authored position reproducible.
const stressFaceText = {
	"long-clue": (page) => page.prompt.clue,
	"longest-explanation": (page) => page.explanation,
};

export const stressFaceNames = Object.keys(stressFaceText);

// Long text faces exercise the printed card at its largest authored content.
const findLongestFace = (forest, text) => {
	let longest = { id: null, length: 0 };
	for (const { id } of forest.cards) {
		const length = [...(text(forest.pages[id]) ?? "")].length;
		if (length > longest.length) longest = { id, length };
	}
	if (longest.id === null)
		throw new Error("The Forest deck has no text for a longest-face review");
	return longest.id;
};

export const selectReviewFaces = (forest, configuredFaces) => {
	return {
		...configuredFaces,
		...Object.fromEntries(
			stressFaceNames.map((face) => [
				face,
				findLongestFace(forest, stressFaceText[face]),
			]),
		),
	};
};
