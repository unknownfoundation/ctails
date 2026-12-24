import { logError } from "../../shared/logger.mjs";
import { readPageNotices } from "../../shared/windows/page-notices.mjs";
import { formatWord } from "../shared/script-word-book.mjs";
import { writePageReload } from "./page-lifecycle.mjs";
import { ForestPartError } from "./parts.mjs";

export const showForestNotice = (key, owner, retry) => {
	readPageNotices().show({ owner, words: formatWord(key), label: key, retry });
};

export const showGameProblem = (error) => {
	logError(error);
	showForestNotice("notice.problem", writePageReload, writePageReload);
};

export const showPartError = (error, owner, retry) => {
	if (!(error instanceof ForestPartError)) return showGameProblem(error);
	logError(error);
	showForestNotice("notice.part", owner, retry);
};
