// Seat places use the same localized ordinals as the result.
import { buildSeatPlaceWords } from "../../../shared/seat-places.mjs";
import { T } from "../../../pages/locales.mjs";

export function markedPlace(place, shared = false) {
	const { label, suffix } = buildSeatPlaceWords(place, shared);
	const fill = { count: place, suffix: { label: suffix } };
	const words = T(label, { count: place, suffix: T(suffix) });
	return `<span data-label="${label}" data-label-fill='${JSON.stringify(fill)}'>${words}</span>`;
}
