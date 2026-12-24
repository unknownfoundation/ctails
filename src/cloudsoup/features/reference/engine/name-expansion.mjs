// The supplied expansion is usable only if every initial appears in its word in sequence.
export function prepareNameExpansion(card) {
	if (!card.unfold) return null;
	const words = [];
	for (const { word, letter } of card.unfold.words) {
		if (letter === null) {
			words.push([{ kind: "plain", text: word }]);
			continue;
		}
		const characters = [...word];
		const uppercaseCharacters = characters.map((character) =>
			character.toUpperCase(),
		);
		let position = 0;
		const segments = [];
		for (const initial of letter ?? "") {
			const match = uppercaseCharacters.indexOf(
				initial.toUpperCase(),
				position,
			);
			if (match === -1) return null;
			if (match > position)
				segments.push({
					kind: "remainder",
					text: characters.slice(position, match).join(""),
				});
			segments.push({ kind: "letter", text: characters[match] });
			position = match + 1;
		}
		if (position < characters.length)
			segments.push({
				kind: "remainder",
				text: characters.slice(position).join(""),
			});
		words.push(segments);
	}
	return { lead: card.unfold.lead, words, tail: card.unfold.tail };
}
