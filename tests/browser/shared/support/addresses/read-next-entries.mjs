export const readNextEntries = (names) => {
	return names.map((link) => ({
		id: link.getAttribute("href").slice(1),
		name: link.textContent.trim(),
		end: link.parentElement
			.querySelector(".next-when time")
			.getAttribute("datetime"),
	}));
};
