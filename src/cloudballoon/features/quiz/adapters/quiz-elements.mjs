import { findElement, selectElements } from "../../../adapters/core.mjs";

export const readQuizElements = () => ({
	questionCards: selectElements(".question"),
	end: findElement("#end"),
});
