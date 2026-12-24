import { readQuizElement, listQuizElements } from "../../../adapters/core.mjs";

export const readQuizElements = () => ({
	questionCards: listQuizElements(".question"),
	end: readQuizElement("#end"),
});
