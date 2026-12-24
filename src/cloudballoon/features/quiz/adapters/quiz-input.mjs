export const readSittingSeed = () =>
	crypto.getRandomValues(new Uint32Array(1))[0];
export const writeQuizDestination = (destination) => {
	location.href = destination;
};
export const buildQuizElement = (tag) => document.createElement(tag);
