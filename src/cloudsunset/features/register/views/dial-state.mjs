// The held dial keeps the sun under the reader's pointer.
export const paintDialHeld = (root, held) => {
	if (held) root.classList.add("is-held");
	else root.classList.remove("is-held");
};

export function paintSliderPlacement(dial, input, wide) {
	if (wide) dial.prepend(input);
	else dial.append(input);
}

export function paintPeriodFacts(button) {
	const facts = button.previousElementSibling;
	button.querySelector(".cell-facts").prepend(...facts.childNodes, " ");
	facts.remove();
}

export const paintPeriodJump = (button) => {
	button.hidden = false;
};

export const paintDialVisible = (dial) => {
	dial.hidden = false;
};

export const paintDialAvailable = (root) => root.classList.add("has-dial");
