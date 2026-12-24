import {
	listQuizElements,
	readQuizElement,
} from "../../../adapters/page-elements.mjs";
import { END_ID } from "../consts/quiz-selectors.mjs";

export const readQuizElements = () => ({
	questionCards: listQuizElements(".question"),
	end: readQuizElement(`#${END_ID}`),
});

export const buildQuestionCardCopy = (template) => {
	return template.cloneNode(true);
};
