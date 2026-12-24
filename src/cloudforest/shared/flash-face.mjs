// All Flash faces print the supplied worth where the rest of the deck prints rank.
const cornerRank = /<b class="rk"[^>]*>[^<]*<\/b>/;

export function renderFlashFace(
	face,
	worth,
	attributes = "",
	requiredCornerId,
) {
	if (requiredCornerId !== undefined && !cornerRank.test(face))
		throw new Error("Flash: no corner in the face of " + requiredCornerId);
	return face
		.replace(/ data-id="[^"]*"/, "")
		.replace(
			cornerRank,
			'<b class="rk worth"' + attributes + ">" + worth + "</b>",
		);
}
