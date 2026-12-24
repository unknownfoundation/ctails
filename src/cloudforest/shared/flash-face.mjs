// All Flash faces print the supplied worth where the rest of the deck prints rank.
const cardDataIdAttributePattern = / data-id="[^"]*"/;
const cornerRank = /<b class="rank"[^>]*>[^<]*<\/b>/;

export function renderFlashFace({
	face,
	worth,
	attributes = "",
	requiredCornerId,
}) {
	if (requiredCornerId !== undefined && !cornerRank.test(face))
		throw new Error(`Flash: no corner in the face of ${requiredCornerId}`);
	return face
		.replace(cardDataIdAttributePattern, "")
		.replace(cornerRank, `<b class="rank worth"${attributes}>${worth}</b>`);
}
