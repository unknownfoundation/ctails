export const paintTableCover = (table, cover) => {
	table.dataset.cover = cover;
};

export const isQuestionReady = (question) =>
	!(question.hidden || question.getAnimations().length);

export const isQuestionShowing = (question) => question && !question.hidden;

export const isQuestionHidden = (question) => question.hidden;

export const readTableCover = (table) => table.dataset.cover;
