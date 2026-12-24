// Read review query inputs without acting on the page or changing the query.
export function listTableAddressParameters(parameterNames) {
	return [
		parameterNames.state,
		parameterNames.screen,
		parameterNames.game,
		parameterNames.seats,
		parameterNames.turn,
		parameterNames.critter,
	];
}

export function hasTableAddress(query, parameters) {
	return listTableAddressParameters(parameters).some((name) => query.has(name));
}

export function readReviewNormalization(query, parameters, isKnownGame) {
	return {
		invalidGame:
			query.has(parameters.game) && !isKnownGame(query.get(parameters.game)),
		legacyPause: query.get(parameters.state) === "abandon",
	};
}
