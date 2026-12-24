// A figure may carry several shareable fact addresses, including their original order.
import { TOP_SECTION_HEADING } from "./card-sections.mjs";

import { TRACK_ITEMS } from "../consts/comparison.mjs";
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { resolveSectionColumns } from "./section-columns.mjs";

export const buildCardNumbers = (card) => {
	return {
		heading: TOP_SECTION_HEADING,
		tracks: resolveSectionColumns(TRACK_ITEMS, card.numbers.length),
		figures: card.numbers.map((figure) => ({
			figure,
			anchors: figure.facts.map((pointer) => buildDomId(pointer)),
		})),
	};
};
