export const forestControl = (selector, action) => {
	const element = [...document.querySelectorAll(selector)].find((candidate) => {
		if (
			candidate.closest("[hidden],[inert],dialog:not([open])") ||
			!candidate.checkVisibility({ visibilityProperty: true })
		)
			return false;
		if (
			action !== "read" &&
			candidate.matches(".pick,#draw-card,[data-move]") &&
			candidate.closest("#table[data-moving]")
		)
			return false;
		const section = candidate.closest("main > .screen, main > #table");
		if (
			section &&
			(section.id === "table" ? "play" : section.id) !==
				document.querySelector("main").dataset.screen
		)
			return false;
		const phase = candidate.closest("[data-in]");
		return (
			!phase ||
			phase.dataset.in
				.split(" ")
				.includes(document.querySelector("#table").dataset.gameState)
		);
	});
	if (!element) return null;
	if (action === "focus") {
		element.focus();
		return element === document.activeElement;
	}
	if (action === "click") {
		if (element.disabled || element.getAttribute("aria-disabled") === "true")
			return false;
		element.click();
		return true;
	}
	return { text: element.textContent, dataset: { ...element.dataset } };
};
