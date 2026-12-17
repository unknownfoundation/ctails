// Read the following rows before disclosure changes their vertical positions.
import { main, $$, foot } from "../../../adapters/reference-page.mjs";

export function measureFollowingRows(row, isAnimated) {
	const list = row.closest(".area-view") || main;
	const below = isAnimated
		? $$(".rows > li", list)
				.filter(
					(li) =>
						li.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING,
				)
				.concat(foot)
		: [];
	const before = below.map((element) => element.getBoundingClientRect().top);
	return { below, before };
}

export function animateFollowingRows({ below, before }) {
	below.forEach((element, i) => {
		const displacement = before[i] - element.getBoundingClientRect().top;
		if (!displacement) return;
		element.style.transition = "none";
		element.style.transform = "translateY(" + displacement + "px)";
		element.getBoundingClientRect();
		element.style.transition = "transform var(--dur-open) var(--e-out)";
		element.style.transform = "";
		element.addEventListener("transitionend", function off() {
			element.style.transition = "";
			element.removeEventListener("transitionend", off);
		});
	});
}
