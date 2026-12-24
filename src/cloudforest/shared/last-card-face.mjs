// The physical card stays the same before and after its question is bound.

import { JOKER_KIND_ID } from "../consts/deck-vocabulary.mjs";
import { EFFECT_PLAY_AGAIN } from "../consts/game-vocabulary.mjs";
import rankArt from "../consts/last-card-art.mjs";
import { CARD_CORNER_CLASS } from "../consts/page-markup.mjs";
import { renderAreaCardCaption } from "./area-card-caption.mjs";
import { renderDecorativeSuit } from "./card.mjs";
import { formatJokerArtKey } from "./format-joker-art-key.mjs";

const renderLastCardSign = (
	kind,
	{ count, formatWord, escape: formatHtmlText, mark },
) => {
	const shape = {
		jack: "skip",
		ace: "reverse",
		[EFFECT_PLAY_AGAIN]: "again",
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
};

const formatFaceIdentity = ({
	place,
	copyNumber,
	formatWord,
	formatSuitWord,
}) => {
	const key = place.artId
		? formatJokerArtKey(place.artId)
		: formatSuitWord(place.suit);
	const name = formatWord(key);
	return copyNumber > 1
		? formatWord("card.faceCopy", { name, count: copyNumber })
		: name;
};

const renderSign = (signName, className = "sign") =>
	renderDecorativeSuit(signName, { className, hasSuitMark: true });

const buildFaceArt = (
	{ joker, followMark, suit, artId, showEffects, kind },
	formatHtmlText,
) => {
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
};

export const renderLastCardFace = (
	place,
	{
		effect,
		copyNumber,
		followMark,
		areaName,
		formatWord,
		formatSuitWord,
		escape: formatHtmlText,
		mark = () => "",
		markRank = () => "",
		showEffects = true,
		decorative = false,
	},
) => {
	const { id, rank, kind, suit, artId, caption } = place;
	const joker = kind === JOKER_KIND_ID;
	// A joker has no suit of its own: its corner holds its star, and under it, once named, the suit to follow, as a card's
	// corner holds its rank and its suit.
	const { marks, art, jokerFollows } = buildFaceArt(
		{ joker, followMark, suit, artId, showEffects, kind },
		formatHtmlText,
	);
	const hasEffect = showEffects && effect && !joker;
	const hint = hasEffect
		? '<span class="effect-corner">' +
			renderLastCardSign(effect.kind, {
				count: effect.count,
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
				formatHtmlText(
					formatWord(
						`card.effect.${effect.kind}`,
						{ count: effect.count },
						effect.count,
					),
				) +
				'"' +
				mark(`card.effect.${effect.kind}`, effect.count)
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
};
