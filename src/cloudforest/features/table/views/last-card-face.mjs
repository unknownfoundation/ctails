// The physical card stays the same before and after its question is bound.
import { LAST_CARD_EFFECT_COUNT_FIELDS } from "../../../engine/games/last-card-effect.mjs";
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import { renderAreaCardCaption } from "./area-card-caption.mjs";

const RANK_ART = {
	jack: "fox-head",
	queen: "boar",
	king: "wolf-howl",
	ace: "oak",
};

export function renderLastCardFace(
	place,
	{
		rule,
		copyNumber,
		followMark,
		areaName,
		word,
		suitWord,
		escape: formatHtmlText,
		mark = () => "",
		markRank = () => "",
		showEffects = true,
		again = false,
		decorative = false,
	},
) {
	const { id, rank, kind, suit, artId, caption } = place;
	const joker = kind === JOKER_KIND_ID;
	const key = "card.effect." + (kind === "ace" && again ? "aceAgain" : kind);
	const sign = (name, cls = "sign") =>
		'<svg class="' +
		cls +
		'" data-suit="' +
		formatHtmlText(name) +
		'" aria-hidden="true"><use href="#s-' +
		formatHtmlText(name) +
		'"></use></svg>';
	// A joker has no suit of its own: its corner holds its star, and under it, once named, the suit to follow, as a card's
	// corner holds its rank and its suit.
	const jokerFollows = joker && Boolean(followMark);
	const marks = jokerFollows ? sign(followMark) : joker ? "" : sign(suit);
	const picture = artId ?? (showEffects ? RANK_ART[kind] : undefined);
	const art = picture
		? '<svg class="art" data-art="' +
			formatHtmlText(picture) +
			'" aria-hidden="true"><use href="#gi-' +
			formatHtmlText(picture) +
			'"></use></svg>'
		: sign(suit, "art");
	const effect = rule[LAST_CARD_EFFECT_COUNT_FIELDS[kind]];
	const hasEffect = showEffects && kind !== "number" && !joker;
	const hint = hasEffect
		? '<span class="effect-corner">' +
			lastCardSign(kind, {
				again,
				count: effect,
				word,
				escape: formatHtmlText,
				mark,
			}) +
			"</span>"
		: "";
	const label = joker ? word("card.jokerMark") : rank;
	const identityName = decorative
		? ""
		: faceIdentity(place, copyNumber, word, suitWord);
	const identity =
		!joker || copyNumber === undefined
			? ""
			: '<span class="card-identity">' +
				formatHtmlText(identityName) +
				"</span>";
	const name = decorative
		? ""
		: word("card.playName", { rank: label, suit: identityName });
	const spokenName = areaName
		? word("card.playCaption", { card: name, caption: areaName })
		: name;
	const follow =
		followMark && !jokerFollows
			? '<span class="follow-mark">' + sign(followMark, "suit-sign") + "</span>"
			: "";
	const pileName = followMark
		? word("heap.follow", {
				card: spokenName,
				suit: word(suitWord(followMark)),
			})
		: spokenName;
	const nameAttributes = decorative
		? ""
		: ' role="img" aria-label="' + formatHtmlText(pileName) + '"';
	const description =
		!decorative && hasEffect
			? ' aria-description="' +
				formatHtmlText(word(key, { count: effect }, effect)) +
				'"' +
				mark(key, effect)
			: "";
	const area = areaName
		? renderAreaCardCaption({
				area: caption,
				name: areaName,
				escape: formatHtmlText,
			})
		: "";
	const cardId = decorative ? "" : ' data-id="' + formatHtmlText(id) + '"';
	return (
		'<span class="card last-card-face"' +
		cardId +
		' data-kind="' +
		formatHtmlText(kind) +
		'" data-suit="' +
		formatHtmlText(suit ?? JOKER_KIND_ID) +
		'"' +
		nameAttributes +
		description +
		'><span class="corner"><b class="rk"' +
		(joker ? mark("card.jokerMark") : markRank(rank)) +
		">" +
		formatHtmlText(label) +
		"</b>" +
		hint +
		marks +
		"</span>" +
		'<span class="field">' +
		art +
		identity +
		"</span>" +
		area +
		follow +
		"</span>"
	);
}

function lastCardSign(
	kind,
	{ again = false, count, word, escape: formatHtmlText, mark = () => "" },
) {
	const shape = {
		jack: "skip",
		ace: again ? "again" : "reverse",
		[JOKER_KIND_ID]: JOKER_KIND_ID,
	}[kind];
	if (shape)
		return (
			'<svg class="effect-sign" data-effect="' +
			formatHtmlText(kind) +
			'" aria-hidden="true"><use href="#effect-' +
			shape +
			'"></use></svg>'
		);
	const key = "card.mark." + kind;
	return (
		'<span class="effect-figure" data-effect="' +
		formatHtmlText(kind) +
		'" aria-hidden="true"' +
		mark(key, count) +
		">" +
		formatHtmlText(word(key, { count })) +
		"</span>"
	);
}

function faceIdentity(place, copyNumber, word, suitWord) {
	const key = place.artId
		? "card.jokerArt." +
			place.artId.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
		: suitWord(place.suit);
	const name = word(key);
	return copyNumber > 1
		? word("card.faceCopy", { name, count: copyNumber })
		: name;
}
