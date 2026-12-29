// Saving problems leave the quiz and its timer live.
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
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
