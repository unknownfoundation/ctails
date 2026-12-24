// Section addresses keep deep links to a service card.
import { buildSectionHeadingId } from "../engine/card-sections.mjs";

const renderDetailSection = ({
	id,
	title,
	body,
	heading,
	attrs: attributes = ' class="section"',
	aliases = [],
	afterBody = "",
}) => {
	const headId = buildSectionHeadingId(id);
	const targets = aliases
		.map((alias) => `<span id="${alias}" class="section-alias"></span>`)
		.join("");
	return `<section${attributes} id="${id}" aria-labelledby="${headId}">${targets}<div class="section-head"><${heading} id="${headId}" tabindex="-1">${title}</${heading}></div>${body}${afterBody}</section>`;
};

export { renderDetailSection };
