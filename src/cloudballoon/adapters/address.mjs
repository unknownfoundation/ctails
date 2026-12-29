export const writeQuizDestination = (destination) => {
	location.href = destination;
};

export const isPlainClick = (event) =>
	!(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
