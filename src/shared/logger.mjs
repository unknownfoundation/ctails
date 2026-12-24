export const logError = (...messages) => {
	// biome-ignore lint/suspicious/noConsole: the one place the site writes to the console
	console.error(...messages);
};
