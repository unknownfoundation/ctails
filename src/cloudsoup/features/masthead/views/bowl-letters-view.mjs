import { BOWL_LETTERS_CLASS } from "../../../consts/page-selectors.mjs";

export const paintBowlLetters = ({ pageDocument, masthead, names, bounds }) => {
	const letters = pageDocument.createElement("span");
	letters.className = BOWL_LETTERS_CLASS;
	letters.setAttribute("aria-hidden", "true");
	letters.style.setProperty("--bowl-left", `${bounds.left}px`);
	letters.style.setProperty("--bowl-top", `${bounds.top}px`);
	letters.style.setProperty("--bowl-width", `${bounds.width}px`);
	letters.style.setProperty("--bowl-height", `${bounds.height}px`);
	for (const name of names) {
		const letter = pageDocument.createElement("b");
		letter.textContent = name;
		letters.appendChild(letter);
	}
	masthead.appendChild(letters);
	return letters;
};

export const clearBowlLetters = (letters) => letters.remove();
