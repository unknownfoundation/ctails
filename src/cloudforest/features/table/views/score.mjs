// Seat places use the same localized ordinals as the result.
import { buildSeatPlaceWords } from "../../../shared/seat-places.mjs";

export const renderMarkedPlace = (place, renderWord, firstPlace) => {
	const { label, suffix } = buildSeatPlaceWords(place, false, firstPlace);
	const fill = { count: place, suffix: { label: suffix } };
	const words = renderWord(label, { count: place, suffix: renderWord(suffix) });
	return `<span data-label="${label}" data-label-fill='${JSON.stringify(fill)}'>${words}</span>`;
};
