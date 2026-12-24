export const bindGroupEntrance = (groups, onEntrance, view = window) => {
	const seen = new view.IntersectionObserver((entries) => {
		for (const entry of entries) {
			if (entry.isIntersecting) {
				seen.unobserve(entry.target);
				onEntrance(entry.target);
			}
		}
	});
	for (const group of groups) seen.observe(group);
};
