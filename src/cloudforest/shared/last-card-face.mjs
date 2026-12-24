// The physical card stays the same before and after its question is bound.
import { CARD_CORNER_CLASS } from "../consts/page-markup.mjs";
import rankArt from "../consts/last-card-art.mjs";
import { LAST_CARD_EFFECT_COUNT_FIELDS } from "../consts/last-card-effect-fields.mjs";
import { JOKER_KIND_ID } from "../engine/deck/deck-vocabulary.mjs";
import { formatJokerArtKey } from "./format-joker-art-key.mjs";
import { renderAreaCardCaption } from "./area-card-caption.mjs";

export function renderLastCardFace(
	place,
	{
		rule,
		copyNumber,
		followMark,
		areaName,
		formatWord,
		formatSuitWord,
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
	const key = `card.effect.${kind === "ace" && again ? "aceAgain" : kind}`;
	const renderSign = (signName, className = "sign") =>
		'<svg class="' +
		className +
		'" data-suit="' +
		formatHtmlText(signName) +
		'" aria-hidden="true"><use href="#suit-' +
		formatHtmlText(signName) +
		'"></use></svg>';
	// A joker has no suit of its own: its corner holds its star, and under it, once named, the suit to follow, as a card's
	// corner holds its rank and its suit.
	const { marks, art, jokerFollows } = buildFaceArt(
		{ joker, followMark, suit, artId, showEffects, kind },
		renderSign,
		formatHtmlText,
	);
	const effect = rule[LAST_CARD_EFFECT_COUNT_FIELDS[kind]];
	const hasEffect = showEffects && kind !== "number" && !joker;
	const hint = hasEffect
		? '<span class="effect-corner">' +
			renderLastCardSign(kind, {
				again,
				count: effect,
				formatWord,
				escape: formatHtmlText,
				mark,
			}) +
			"</span>"
		: "";
	const label = joker ? formatWord("card.jokerMark") : rank;
	const identityName = decorative
		? ""
		: formatFaceIdentity({ place, copyNumber, formatWord, formatSuitWord });
	const identity =
		!joker || copyNumber === undefined
			? ""
			: '<span class="card-identity">' +
				formatHtmlText(identityName) +
				"</span>";
	const name = decorative
		? ""
		: formatWord("card.playName", { rank: label, suit: identityName });
	const spokenName = areaName
		? formatWord("card.playCaption", { card: name, caption: areaName })
		: name;
	const follow =
		followMark && !jokerFollows
			? '<span class="follow-mark">' +
				renderSign(followMark, "suit-sign") +
				"</span>"
			: "";
	const pileName = followMark
		? formatWord("heap.follow", {
				card: spokenName,
				suit: formatWord(formatSuitWord(followMark)),
			})
		: spokenName;
	const nameAttributes = decorative
		? ""
		: ` role="img" aria-label="${formatHtmlText(pileName)}"`;
	const description =
		!decorative && hasEffect
			? ' aria-description="' +
				formatHtmlText(formatWord(key, { count: effect }, effect)) +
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
	const cardId = decorative ? "" : ` data-id="${formatHtmlText(id)}"`;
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
		'><span class="' +
		CARD_CORNER_CLASS +
		'"><b class="rank"' +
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

function renderLastCardSign(
	kind,
	{ again = false, count, formatWord, escape: formatHtmlText, mark = () => "" },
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
	const key = `card.mark.${kind}`;
	return (
		'<span class="effect-figure" data-effect="' +
		formatHtmlText(kind) +
		'" aria-hidden="true"' +
		mark(key, count) +
		">" +
		formatHtmlText(formatWord(key, { count })) +
		"</span>"
	);
}

function formatFaceIdentity({ place, copyNumber, formatWord, formatSuitWord }) {
	const key = place.artId
		? formatJokerArtKey(place.artId)
		: formatSuitWord(place.suit);
	const name = formatWord(key);
	return copyNumber > 1
		? formatWord("card.faceCopy", { name, count: copyNumber })
		: name;
}

function buildFaceArt(
	{ joker, followMark, suit, artId, showEffects, kind },
	renderSign,
	formatHtmlText,
) {
	const jokerFollows = joker && Boolean(followMark);
	let marks;
	if (jokerFollows) {
		marks = renderSign(followMark);
	} else {
		if (joker) {
			marks = "";
		} else {
			marks = renderSign(suit);
		}
	}
	const picture = artId ?? (showEffects ? rankArt[kind] : undefined);
	const art = picture
		? '<svg class="art" data-art="' +
			formatHtmlText(picture) +
			'" aria-hidden="true"><use href="#game-icon-' +
			formatHtmlText(picture) +
			'"></use></svg>'
		: renderSign(suit, "art");
	return { marks, art, jokerFollows };
}
