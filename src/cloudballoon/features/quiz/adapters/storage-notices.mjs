// Saving problems leave the quiz and its timer live.
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import {
	reviewParameters,
	parameters,
	formatWord,
} from "../../../adapters/core.mjs";
export function showNotice() {
	readPageNotices().show({
		owner: showNotice,
		words: formatWord("notice.lost"),
		label: "notice.lost",
	});
}
export function showStorageUnavailable() {
	readPageNotices().show({
		owner: showStorageUnavailable,
		words: formatWord("notice.unavailable"),
		label: "notice.unavailable",
	});
}

export function showReviewStorageNotices() {
	if (parameters.get(reviewParameters.notice) === "1") showNotice();
	if (parameters.get(reviewParameters.notice) === "unavailable")
		showStorageUnavailable();
}
