export const OWL_PORTRAIT_SLOT_PATTERN = Object.freeze({
	source: "(\\{(?:name|answerer)\\})",
	flags: "",
});

export const OWL_SLOT_PATTERN = Object.freeze({
	source: "\\{(\\w+)\\}",
	flags: "g",
});

export const selectNextOwlLine = (lines, previous, random) => {
	// A mood with one line has nothing else to show, so that line repeats.
	const hasAlternative = lines.length > 1;
	const choices = lines
		.map((_value, index) => index)
		.filter((index) => !hasAlternative || index !== previous);
	return choices[Math.floor(random() * choices.length)];
};

export const resolveOwlPrompt = (
	previous,
	{ key, fields, variants, random },
) => {
	if (previous?.key === key) return previous;
	const lines = variants[key];
	if (!lines?.length) throw new Error(`Missing owl variants for ${key}`);
	const last = previous?.last ?? {};
	const index = selectNextOwlLine(lines, last[key], random);
	return { key, fields, index, last: { ...last, [key]: index } };
};
