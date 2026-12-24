// The held dial keeps the sun under the reader's pointer.
export const paintDialHeld = (root, held) => {
	if (held) root.classList.add("is-held");
	else root.classList.remove("is-held");
};

export function placeSlider(dial, input, wide) {
	if (wide) dial.prepend(input);
	else dial.append(input);
}

export function placePeriodFacts(button) {
	const facts = button.previousElementSibling;
	button.querySelector(".cell-facts").prepend(...facts.childNodes, " ");
	facts.remove();
}

export const showPeriodJump = (button) => {
	button.hidden = false;
};

export const revealDial = (dial) => {
	dial.hidden = false;
};

export const paintDialAvailable = (root) => root.classList.add("has-dial");
