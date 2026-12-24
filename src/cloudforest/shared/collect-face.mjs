// A Collect face draws its service from the supplied card.
import { JOKER_KIND_ID } from "../engine/deck/deck-vocabulary.mjs";
// Collect keeps the full service name with the face even when only its icon is visible.

export function renderCollectFace(
	place,
	{
		service,
		formatWord,
		formatSuitWord,
		escape: formatHtmlText,
		markRank = () => "",
	},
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
	const label = joker ? formatWord("card.jokerMark") : rank;
	const name = joker
		? formatWord(
				"card.jokerArt." +
					artId.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase()),
			)
		: service
			? formatWord("collect.cardName", {
					service: service.service,
					rank,
					suit: formatWord(formatSuitWord(suit)),
				})
			: rank + " " + formatWord(formatSuitWord(suit));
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

export function renderCollectAim(
	entries,
	matched,
	{ service, formatWord, escape: formatHtmlText },
) {
	return entries
		.map((id, index) => {
			const entry = service(id);
			if (!entry?.tile) throw new Error("Collect list has no icon for " + id);
			const { tile, service: name } = entry;
			const label = formatWord(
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
