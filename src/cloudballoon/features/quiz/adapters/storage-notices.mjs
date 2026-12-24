// Saving problems leave the quiz and its timer live.
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { PARAM, params, say } from "../../../adapters/core.mjs";
export function showNotice() {
	readPageNotices().show({
		owner: showNotice,
		words: say("notice.lost"),
		label: "notice.lost",
	});
}
export function showStorageUnavailable() {
	readPageNotices().show({
		owner: showStorageUnavailable,
		words: say("notice.unavailable"),
		label: "notice.unavailable",
	});
}

export function showReviewStorageNotices() {
	if (params.get(PARAM.notice) === "1") showNotice();
	if (params.get(PARAM.notice) === "unavailable") showStorageUnavailable();
}
