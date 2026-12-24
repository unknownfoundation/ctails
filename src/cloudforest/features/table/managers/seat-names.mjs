// Names are drawn from the table's recorded players and setup suggestions.
let readSetupNameSuggestions;

export const bindBoardNames = (readSetupNameSuggestionsInput) => {
	readSetupNameSuggestions = readSetupNameSuggestionsInput;
};

export const buildBoardNames = (tablePosition) => {
	const names = readSetupNameSuggestions();
	return Object.fromEntries(
		tablePosition.seats.map(({ id, slots }) => [
			id,
			tablePosition.playerNames[id] ?? names[slots[0]],
		]),
	);
};
