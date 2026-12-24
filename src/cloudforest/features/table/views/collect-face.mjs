// A Collect face draws its service from the supplied card.
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
// Collect keeps the full service name with the face even when only its icon is visible.

export function collectFace(
	place,
	{ service, word, suitWord, escape: formatHtmlText, markRank = () => "" },
) {
	const { id, kind, rank, suit, artId } = place;
	const joker = kind === JOKER_KIND_ID;
	if (!joker && place.service && !service?.tile)
		throw new Error("Collect card " + id + " has no icon for " + place.service);
	const sign = suit
		? '<svg class="sign" aria-hidden="true"><use href="#s-' +
			formatHtmlText(suit) +
			'"></use></svg>'
		: "";
	const portrait = artId ?? suit;
	const art =
		'<svg class="art" aria-hidden="true"><use href="#' +
		(joker ? "gi-" : "s-") +
		formatHtmlText(portrait) +
		'"></use></svg>';
	const icon = !service
		? ""
		: '<span class="caption" data-caption="service">' +
			service.tile +
			"</span>";
	const label = joker ? word("card.jokerMark") : rank;
	const name = joker
		? word(
				"card.jokerArt." +
					artId.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
			)
		: service
			? word("collect.cardName", {
					service: service.service,
					rank,
					suit: word(suitWord(suit)),
				})
			: rank + " " + word(suitWord(suit));
	return (
		'<span class="card collect-face" data-id="' +
		formatHtmlText(id) +
		'" data-kind="' +
		formatHtmlText(kind) +
		'" data-suit="' +
		formatHtmlText(suit ?? JOKER_KIND_ID) +
		'" role="img" aria-label="' +
		formatHtmlText(name) +
		'"><span class="corner"><b class="rk"' +
		(joker ? ' data-label="card.jokerMark"' : markRank(rank)) +
		">" +
		formatHtmlText(label) +
		"</b>" +
		sign +
		'</span><span class="field">' +
		art +
		"</span>" +
		icon +
		"</span>"
	);
}

export function collectAim(
	entries,
	matched,
	{ service, word, escape: formatHtmlText },
) {
	return entries
		.map((id, index) => {
			const entry = service(id);
			if (!entry?.tile) throw new Error("Collect list has no icon for " + id);
			const { tile, service: name } = entry;
			const label = word(
				matched[index] ? "collect.matched" : "collect.unmatched",
				{ service: name },
			);
			return (
				"<li" +
				(matched[index] ? " data-matched" : "") +
				">" +
				tile +
				'<span class="visually-hidden">' +
				formatHtmlText(label) +
				"</span></li>"
			);
		})
		.join("");
}
