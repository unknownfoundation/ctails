// All live Collect faces use the same service and word lookup for a physical card.
import { readBoardViews } from "../adapters/board-script.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import { collectServices } from "./table-opening.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

export function buildCollectFaceMarkup(card) {
	return readBoardViews().renderCollectFace(card, {
		service: collectServices.get(card.service),
		formatWord,
		formatSuitWord,
		escape: formatHtmlText,
	});
}
