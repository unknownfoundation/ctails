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
	masthead: ".svc-head > .masthead",
	defs: ".svc-head > .defs",
	pic: ".svc-head > .pic",
	bowl: ".svc-head > .card-mascot > .bowl",
	lead: ".svc-head > .lead",
};

export const plateAndNoteSelectors = {
	plate: ".svc-head > .masthead .plate",
	note: ".col-main .retire",
};
