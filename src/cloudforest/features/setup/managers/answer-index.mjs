// A decoded answer index is shared across the setup and restored tables.
import { readPackedJson } from "../adapters/packed-json.mjs";
import { buildAnswerHistory } from "../../../adapters/answer-history.mjs";
import { loadPart, ForestPartError } from "../../../adapters/parts.mjs";
export let answerHistory;

let answerIndexLoad;
let storageSource;
let showAnswerStorageNotice;

export function startAnswerIndex(source, notice) {
	storageSource = source;
	showAnswerStorageNotice = notice;
}

export function loadAnswerIndex() {
	answerIndexLoad ??= loadPart("answer-index")
		.then(async (packed) => {
			try {
				return await readPackedJson(packed);
			} catch (cause) {
				throw new ForestPartError("The answer index could not be decoded", {
					cause,
				});
			}
		})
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
}
