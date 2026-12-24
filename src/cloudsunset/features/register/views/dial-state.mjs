// The held dial keeps the sun under the reader's pointer.
export const paintDialHeld = (root, held) => {
	if (held) root.classList.add("is-held");
	else root.classList.remove("is-held");
};

export const paintSliderPlacement = (dial, input, wide) => {
	if (wide) dial.prepend(input);
	else dial.append(input);
};

export const paintDialVisible = (dial) => {
	dial.hidden = false;
};

export const paintDialAvailable = (root) => root.classList.add("has-dial");
