export const pileFlight = (id) => {
	const selector = ".pile-stack > [data-card=" + JSON.stringify(id) + "]";
	return (
		"document.querySelector(" +
		JSON.stringify(selector) +
		")?.getAnimations().find(animation=>animation.effect.getKeyframes().some(frame=>frame.transform))"
	);
};
