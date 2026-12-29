// The same screen decides whether to prepare a table at build time and open one on a visit.
export const hasReviewAddress = (address, parameterNames) =>
	address.has(parameterNames.screen);

export const hasTableAddress = (query, parameters) =>
	["table", "end"].includes(query.get(parameters.screen));

// Sound and the frame of a ceremony or shuffle are applied after the position is restored.
export const buildPreparedTableKey = (query, names) => {
	const position = new URLSearchParams(query);
	position.delete(names.sound);
	position.delete(names.awards);
	position.delete(names["shuffle-time"]);
	position.sort();
	return position.toString();
};
