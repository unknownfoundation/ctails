// The quiz retains its review address for the duration of a visit.
export const NO_SCRIPT = "noscript";

export let reviewParameters;

export let parameters;

export let reviewState;

export const writeQuizDestination = (destination) => {
	location.href = destination;
};

export const isPlainClick = (event) =>
	!(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);

export const writeQuizAddress = (settings) => {
	reviewParameters = settings.params;
	parameters = settings.reviewQuery;
	reviewState = parameters.get(reviewParameters.state);
};
