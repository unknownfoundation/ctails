// The physical card stays the same before and after its question is bound.
import { renderAreaCardCaption } from "./area-card-caption.mjs";
const JOKER_FACE = "joker";
const RANK_ART = {
	jack: "fox-head",
	queen: "boar",
	king: "wolf-howl",
	ace: "oak",
};

function lastCardSign(
	kind,
	{ again = false, count, word, escape: escapeHtml, mark = () => "" },
) {
	const shape = {
		jack: "skip",
		ace: again ? "again" : "reverse",
		[JOKER_FACE]: JOKER_FACE,
	}[kind];
	if (shape)
		return (
			'<svg class="effect-sign" data-effect="' +
			escapeHtml(kind) +
			'" aria-hidden="true"><use href="#effect-' +
			shape +
			'"></use></svg>'
		);
	const key = "card.mark." + kind;
	return (
		'<span class="effect-figure" data-effect="' +
		escapeHtml(kind) +
		'" aria-hidden="true"' +
		mark(key, count) +
		">" +
		escapeHtml(word(key, { count })) +
		"</span>"
	);
}
export function numberLastCardCopies(places) {
	// The place order survives a draw, a move and a restore, and returned places are appended.
	const counts = new Map();
	const copies = new Map();
	for (const { id, rank, suit, artId } of places) {
		const face = rank + "/" + (artId ?? suit);
		const number = (counts.get(face) ?? 0) + 1;
		counts.set(face, number);
		copies.set(id, number);
	}
	return copies;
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

export function renderLastCardFace(
	place,
	{
		rule,
		copyNumber,
		followMark,
		areaName,
		word,
		suitWord,
		escape: escapeHtml,
		mark = () => "",
		markRank = () => "",
		showEffects = true,
		again = false,
		decorative = false,
	},
) {
	const { id, rank, kind, suit, artId, caption } = place;
	const joker = kind === JOKER_FACE;
	const key = "card.effect." + (kind === "ace" && again ? "aceAgain" : kind);
	const sign = (name, cls = "sign") =>
		'<svg class="' +
		cls +
		'" data-suit="' +
		escapeHtml(name) +
		'" aria-hidden="true"><use href="#s-' +
		escapeHtml(name) +
		'"></use></svg>';
	// A joker has no suit of its own: its corner holds its star, and under it, once named, the suit to follow, as a card's
	// corner holds its rank and its suit.
	const jokerFollows = joker && Boolean(followMark);
	const marks = jokerFollows ? sign(followMark) : joker ? "" : sign(suit);
	const picture = artId ?? (showEffects ? RANK_ART[kind] : undefined);
	const art = picture
		? '<svg class="art" data-art="' +
			escapeHtml(picture) +
			'" aria-hidden="true"><use href="#gi-' +
			escapeHtml(picture) +
			'"></use></svg>'
		: sign(suit, "art");
	const effect = {
		jack: rule.jackSkipCount,
		queen: rule.queenExtraCount,
		king: rule.kingDrawCount,
	}[kind];
	const hasEffect = showEffects && kind !== "number" && !joker;
	const hint = hasEffect
		? '<span class="effect-corner">' +
			lastCardSign(kind, {
				again,
				count: effect,
				word,
				escape: escapeHtml,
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
			: '<span class="card-identity">' + escapeHtml(identityName) + "</span>";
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
		: ' role="img" aria-label="' + escapeHtml(pileName) + '"';
	const description =
		!decorative && hasEffect
			? ' aria-description="' +
				escapeHtml(word(key, { count: effect }, effect)) +
				'"' +
				mark(key, effect)
			: "";
	const area = areaName
		? renderAreaCardCaption({
				area: caption,
				name: areaName,
				escape: escapeHtml,
			})
		: "";
	const cardId = decorative ? "" : ' data-id="' + escapeHtml(id) + '"';
	return (
		'<span class="card last-card-face"' +
		cardId +
		' data-kind="' +
		escapeHtml(kind) +
		'" data-suit="' +
		escapeHtml(suit ?? JOKER_FACE) +
		'"' +
		nameAttributes +
		description +
		'><span class="corner"><b class="rk"' +
		(joker ? mark("card.jokerMark") : markRank(rank)) +
		">" +
		escapeHtml(label) +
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
