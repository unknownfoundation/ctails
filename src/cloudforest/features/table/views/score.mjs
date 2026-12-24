// Seat places use the same localized ordinals as the result.
import { buildSeatPlaceWords } from "../../../shared/seat-places.mjs";
export function renderMarkedPlace(place, renderWord, shared = false) {
	const { label, suffix } = buildSeatPlaceWords(place, shared);
	const fill = { count: place, suffix: { label: suffix } };
	const words = renderWord(label, { count: place, suffix: renderWord(suffix) });
	return `<span data-label="${label}" data-label-fill='${JSON.stringify(fill)}'>${words}</span>`;
}
