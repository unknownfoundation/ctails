// Live and printed places use the same translation keys.
const ordinals = ["first", "second", "third", "fourth"];

export const buildSeatPlaceWords = (place, shared, firstPlace) => {
	return {
		label: shared ? "score.shared" : "score.place",
		suffix: `score.${ordinals[place - firstPlace]}`,
	};
};
