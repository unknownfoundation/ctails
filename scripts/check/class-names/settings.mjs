// Language and project dictionaries supply names; coding dictionaries also admit abbreviations.
export const CLASS_NAME_SETTINGS = Object.freeze({
	spellingConfig: "cspell.json",
	wordDictionaries: /^(?:en[-_]|project$|\[words\]$)/,
	// These spellings stand for button, JavaScript, and press in the styles.
	clippings: new Set(["btn", "js", "pr"]),
	// A letter alone is a word only in its ordinary English use.
	letters: new Set(["a", "i"]),
});
