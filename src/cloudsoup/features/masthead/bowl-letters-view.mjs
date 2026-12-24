export function paintBowlLetters({ pageDocument, masthead, names, bounds }) {
	const letters = pageDocument.createElement("span");
	letters.className = "soup-bits";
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
	letters.lastChild.addEventListener("animationend", () => letters.remove());
	return letters;
}
