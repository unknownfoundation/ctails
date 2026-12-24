// Read review query inputs without acting on the page or changing the query.
export function listTableAddressParameters(PARAM) {
	return [
		PARAM.state,
		PARAM.screen,
		PARAM.game,
		PARAM.seats,
		PARAM.turn,
		PARAM.critter,
	];
}

export function hasTableAddress(query, params) {
	return listTableAddressParameters(params).some((name) => query.has(name));
}

export function readReviewNormalization(query, params, isKnownGame) {
	return {
		invalidGame: query.has(params.game) && !isKnownGame(query.get(params.game)),
		legacyPause: query.get(params.state) === "abandon",
	};
}
