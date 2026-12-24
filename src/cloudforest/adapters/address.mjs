// Read review query inputs without acting on the page or changing the query.
import { ACTION_ABANDON } from "../consts/game-vocabulary.mjs";

export const listTableAddressParameters = (parameterNames) => {
	return [
		parameterNames.state,
		parameterNames.screen,
		parameterNames.game,
		parameterNames.seats,
		parameterNames.turn,
		parameterNames.critter,
	];
};

export const hasTableAddress = (query, parameters) => {
	return listTableAddressParameters(parameters).some((name) => query.has(name));
};

export const readReviewNormalization = (query, parameters, isKnownGame) => {
	return {
		invalidGame:
			query.has(parameters.game) && !isKnownGame(query.get(parameters.game)),
		legacyPause: query.get(parameters.state) === ACTION_ABANDON,
	};
};
