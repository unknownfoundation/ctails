// A block the page does not hold is null, so callers can distinguish it from a zero-sized block.
export const elementBoxes = (selectors) => {
	const box = (selector) => {
		const element = document.querySelector(selector);
		if (!element) return null;
		const { left, right, top, bottom } = element.getBoundingClientRect();
		return { left, right, top, bottom };
	};
	return Object.fromEntries(
		Object.entries(selectors).map(([name, selector]) => [name, box(selector)]),
	);
};

export const headSelectors = {
	masthead: ".service-head > .masthead",
	defs: ".service-head > .definitions",
	pic: ".service-head > .pictures",
	bowl: ".service-head > .card-mascot > .bowl",
	lead: ".service-head > .lead",
};

export const plateAndNoteSelectors = {
	plate: ".service-head > .masthead .plate",
	note: ".column-main .retire",
};
