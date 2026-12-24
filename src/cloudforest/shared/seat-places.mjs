// Live and printed places use the same translation keys.
const ORDINALS = ["first", "second", "third", "fourth"];

export function buildSeatPlaceWords(place, shared) {
	return {
		label: shared ? "score.shared" : "score.place",
		suffix: "score." + ORDINALS[place - 1],
	};
}
