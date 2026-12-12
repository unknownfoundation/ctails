// Saving problems leave the quiz and its timer live.
import { pageNotices } from "../../shared/interaction/page-notices.mjs";
import { PARAM, params, say } from "./core.mjs";
export function showNotice() {
	pageNotices.show({
		owner: showNotice,
		words: say("notice.lost"),
		label: "notice.lost",
	});
}
export function showStorageUnavailable() {
	pageNotices.show({
		owner: showStorageUnavailable,
		words: say("notice.unavailable"),
		label: "notice.unavailable",
	});
}

export function showReviewStorageNotices() {
	if (params.get(PARAM.notice) === "1") showNotice();
	if (params.get(PARAM.notice) === "unavailable") showStorageUnavailable();
}
