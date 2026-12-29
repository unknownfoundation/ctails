// A decoded answer index is shared across the setup and restored tables.

import { buildAnswerHistory } from "./answer-history.mjs";
import { loadPart } from "./parts.mjs";
import { ANSWER_INDEX_PART } from "../consts/resource-addresses.mjs";
import { readPackedJson } from "../../shared/adapters/packed-json.mjs";

export let answerHistory;

let answerIndexLoad;

let storageSource;

let showAnswerStorageNotice;

export const startAnswerIndex = (source, notice) => {
	storageSource = source;
	showAnswerStorageNotice = notice;
};

export const applyAnswerIndex = () => {
	answerIndexLoad ??= loadPart(ANSWER_INDEX_PART)
		.then(readPackedJson)
		.then((areas) => {
			answerHistory = buildAnswerHistory({
				areas,
				...storageSource,
				notice: showAnswerStorageNotice,
			});
		})
		.catch((error) => {
			answerIndexLoad = null;
			throw error;
		});
	return answerIndexLoad;
};
