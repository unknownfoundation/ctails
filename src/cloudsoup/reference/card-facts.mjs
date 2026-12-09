// A figure may carry several shareable fact addresses, including their original order.
import { makeDomId } from '../../family/lib/addresses.mjs';
import { sectionColumns } from './section-columns.mjs';

export function prepareCardFacts(card) {
  return {
    tracks: sectionColumns('items', card.numbers.length),
    figures: card.numbers.map(figure => ({ figure, anchors: figure.facts.map(pointer => makeDomId(pointer)) })),
  };
}
