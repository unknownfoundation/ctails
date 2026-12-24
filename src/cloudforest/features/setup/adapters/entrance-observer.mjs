export function observeGroupEntrance(groups, onEntrance, view = window) {
	if (!("IntersectionObserver" in view)) {
		groups.forEach(onEntrance);
		return;
	}
	const seen = new view.IntersectionObserver((entries) => {
		entries.forEach((entry) => {
			if (entry.isIntersecting) {
				seen.unobserve(entry.target);
				onEntrance(entry.target);
			}
		});
	});
	for (const group of groups) seen.observe(group);
}
