// A Collect face draws its service from the supplied card.

import { JOKER_KIND_ID } from "../consts/deck-vocabulary.mjs";
import {
	CARD_CORNER_CLASS,
	SERVICE_CAPTION_VALUE,
} from "../consts/page-markup.mjs";
import { renderDecorativeSuit } from "./card.mjs";
import { formatJokerArtKey } from "./format-joker-art-key.mjs";

// Collect keeps the full service name with the face even when only its icon is visible.

export const renderCollectFace = (
	place,
	{
		service,
		formatWord,
		formatSuitWord,
		escape: formatHtmlText,
		markRank = () => "",
	},
) => {
	const { id, kind, rank, suit, artId } = place;
	const joker = kind === JOKER_KIND_ID;
	if (!joker && place.service && !service?.tile)
		throw new Error(`Collect card ${id} has no icon for ${place.service}`);
	const sign = suit ? renderDecorativeSuit(suit) : "";
	const portrait = artId ?? suit;
	const art =
		'<svg class="art" aria-hidden="true"><use href="#' +
		(joker ? "game-icon-" : "suit-") +
		formatHtmlText(portrait) +
		'"></use></svg>';
	const icon = !service
		? ""
		: '<span class="caption" data-caption="' +
			SERVICE_CAPTION_VALUE +
			'">' +
			service.tile +
			"</span>";
	const label = joker ? formatWord("card.jokerMark") : rank;
	let name;
	if (joker) {
		name = formatWord(formatJokerArtKey(artId));
	} else {
		if (service?.service.trim()) {
			name = formatWord("collect.cardName", {
				service: service.service,
				rank,
				suit: formatWord(formatSuitWord(suit)),
			});
		} else {
			name = `${rank} ${formatWord(formatSuitWord(suit))}`;
		}
	}
	return (
		'<span class="card collect-face" data-id="' +
		formatHtmlText(id) +
		'" data-kind="' +
		formatHtmlText(kind) +
		'" data-suit="' +
		formatHtmlText(suit ?? JOKER_KIND_ID) +
		'" role="img" aria-label="' +
		formatHtmlText(name) +
		'"><span class="' +
		CARD_CORNER_CLASS +
		'"><b class="rank"' +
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
};

export const renderCollectAim = (
	entries,
	matched,
	{ service, formatWord, escape: formatHtmlText },
) => {
	return entries
		.map((id, index) => {
			const entry = service(id);
			if (!entry?.tile) throw new Error(`Collect list has no icon for ${id}`);
			const { tile, service: name } = entry;
			let key;
			if (name.trim())
				key = matched[index] ? "collect.matched" : "collect.unmatched";
			else
				key = matched[index]
					? "collect.matchedUnnamed"
					: "collect.unmatchedUnnamed";
			const label = formatWord(key, { service: name });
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
};
