export const subsectionGaps = () => {
	const box = (selector) =>
		document.querySelector(selector).getBoundingClientRect();
	const head = box("#amazon-s3--choosing > .kind-head");
	const text = box("#amazon-s3--data-protection > .settings");
	const link = box("#amazon-s3--data-protection > .web-search-mark");
	const facts = box("#amazon-s3--numbers > .section-head");
	const choice = box("#amazon-s3--choosing");
	return {
		subsection: head.top - text.bottom - link.height,
		choosing: facts.top - choice.bottom,
	};
};
