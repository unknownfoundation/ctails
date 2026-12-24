// Saving problems leave the quiz and its timer live.
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { parameters, reviewParameters } from "../../../adapters/address.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";

export const showLostAnswersNotice = () => {
	readPageNotices().show({
		owner: showLostAnswersNotice,
		words: formatWord("notice.lost"),
		label: "notice.lost",
	});
};

export const showStorageUnavailableNotice = () => {
	readPageNotices().show({
		owner: showStorageUnavailableNotice,
		words: formatWord("notice.unavailable"),
		label: "notice.unavailable",
	});
};

export const showReviewStorageNotices = () => {
	if (parameters.get(reviewParameters.notice) === "1") showLostAnswersNotice();
	if (parameters.get(reviewParameters.notice) === "unavailable")
		showStorageUnavailableNotice();
};
