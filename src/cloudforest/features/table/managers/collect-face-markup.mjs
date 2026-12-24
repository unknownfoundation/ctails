// All live Collect faces use the same service and word lookup for a physical card.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { readBoardViews } from "../../../adapters/board-script.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";

export const buildCollectFaceMarkup = (card, services) => {
	return readBoardViews().renderCollectFace(card, {
		service: services.get(card.service),
		formatWord,
		formatSuitWord,
		escape: formatHtmlText,
	});
};
