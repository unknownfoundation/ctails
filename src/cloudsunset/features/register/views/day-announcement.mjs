// Putting the spoken line first keeps its hidden box out of the register's height.
export function placeDayAnnouncement(pageDocument) {
	const line = pageDocument.createElement("p");
	line.className = "visually-hidden";
	line.setAttribute("aria-live", "polite");
	pageDocument.body.prepend(line);
	return line;
}

export function paintDayAnnouncement(line, text) {
	line.textContent = text;
}
