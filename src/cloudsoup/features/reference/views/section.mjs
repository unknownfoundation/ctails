// Section addresses keep deep links to a service card.
function renderDetailSection({
	id,
	title,
	body,
	heading = "h3",
	attrs: attributes = ' class="section"',
	aliases = [],
	afterBody = "",
}) {
	const headId = id + "--h";
	const targets = aliases
		.map((alias) => `<span id="${alias}" class="section-alias"></span>`)
		.join("");
	return `<section${attributes} id="${id}" aria-labelledby="${headId}">${targets}<div class="section-head"><${heading} id="${headId}" tabindex="-1">${title}</${heading}></div>${body}${afterBody}</section>`;
}

export { renderDetailSection };
