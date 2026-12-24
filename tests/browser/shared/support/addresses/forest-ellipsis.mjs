// Read the one-line treatment of a Forest caption or seat name in the page where it paints.
export const readForestEllipsis = (
	element,
	style = getComputedStyle(element),
) => {
	if (
		!element.matches(".card .caption-text, .seat .who b") ||
		style.textOverflow !== "ellipsis" ||
		style.overflowX !== "hidden" ||
		style.whiteSpace !== "nowrap" ||
		element.scrollHeight > element.clientHeight + 1
	)
		return null;
	const normalize = (text) => text.replace(/\s+/g, " ").trim();
	const fullText = normalize(element.textContent);
	const owner = element.closest('button, .card[role="img"]');
	const label = owner?.getAttribute("aria-label");
	const labelledBy = owner?.getAttribute("aria-labelledby");
	const named = labelledBy
		? labelledBy
				.split(/\s+/)
				.map((id) => document.getElementById(id)?.textContent ?? "")
				.join(" ")
		: label;
	const readsText =
		!element.closest('[aria-hidden="true"]') &&
		(!owner || (owner.matches("button") && !label && !labelledBy));
	// The pile reads its top card. Its lower faces and the shuffle copies are visual only.
	const decorativeFace =
		owner?.matches('.card[role="img"]') &&
		owner.closest(':is(.pile-layer,.shuffle-card)[aria-hidden="true"]');
	const readsLabel =
		named &&
		(decorativeFace || !owner.closest('[aria-hidden="true"]')) &&
		normalize(named).includes(fullText);
	const name = readsText || readsLabel ? fullText : "";
	const canvas = document.createElement("canvas").getContext("2d");
	canvas.font = style.font;
	const room =
		element.clientWidth -
		parseFloat(style.paddingLeft) -
		parseFloat(style.paddingRight);
	const fitsEllipsis = room >= canvas.measureText("…").width;
	return {
		singleLine: true,
		fullText,
		name: fitsEllipsis ? name : "",
		fitsVertically: true,
	};
};
