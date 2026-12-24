// The export orders definitions for reading. The summary and search must refer to the same leading statement.
export const readFirstDefinition = (card) => {
	return card.definitions[0] ?? null;
};
