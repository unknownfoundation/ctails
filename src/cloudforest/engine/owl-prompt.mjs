export function chooseOwlPrompt(previous, { key, fields, variants, random }) {
	if (previous?.key === key) return previous;
	const lines = variants[key];
	if (!lines?.length) throw new Error("Missing owl variants for " + key);
	const last = previous?.last ?? {};
	const index = nextOwlLine(
		lines,
		lines.length === 1 ? undefined : last[key],
		random,
	);
	return { key, fields, index, last: { ...last, [key]: index } };
}

export function nextOwlLine(lines, previous, random) {
	const choices = lines
		.map((_, index) => index)
		.filter((index) => index !== previous);
	return choices[Math.floor(random() * choices.length)];
}
