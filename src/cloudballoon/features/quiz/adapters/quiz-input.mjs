export const readSittingSeed = () =>
	crypto.getRandomValues(new Uint32Array(1))[0];
export const leaveQuizPage = (destination) => {
	location.href = destination;
};
export const makeQuizElement = (tag) => document.createElement(tag);
