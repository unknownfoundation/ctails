// Live and printed places use the same translation keys.
const ordinals = ["first", "second", "third", "fourth"];

export function buildSeatPlaceWords(place, shared) {
	return {
		label: shared ? "score.shared" : "score.place",
		suffix: `score.${ordinals[place - 1]}`,
	};
}
