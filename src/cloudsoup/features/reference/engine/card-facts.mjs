// A figure may carry several shareable fact addresses, including their original order.
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { resolveSectionColumns } from "./section-columns.mjs";

export function prepareCardFacts(card) {
	return {
		tracks: resolveSectionColumns("items", card.numbers.length),
		figures: card.numbers.map((figure) => ({
			figure,
			anchors: figure.facts.map((pointer) => buildDomId(pointer)),
		})),
	};
}
