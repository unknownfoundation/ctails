// About sections follow the family order while allowing product-specific paragraphs and credits.
import { formatHtmlText } from "../markup/escape.mjs";

export const renderAboutBody = ({
	id = "about",
	about,
	product,
	label,
	description,
	facts = "",
	privacy = "",
	credits = "",
	maker,
}) => {
	const renderParagraph = (part, key, attributes = "") =>
		`<p${attributes}>${label(`about.parts.${part}.${key}`)}</p>`;
	const content = {
		what: () => {
			return description ?? renderParagraph("what", product);
		},
		facts: () => {
			return product === "cloudsunset"
				? renderParagraph("facts", "cloudsunsetSources") +
						renderParagraph("facts", product) +
						facts
				: renderParagraph("facts", "text") + facts;
		},
		privacy: () => {
			return renderParagraph("privacy", "text") + privacy;
		},
		unofficial: () => {
			return renderParagraph("unofficial", "text", ' data-notice="unofficial"');
		},
		licences: () => {
			return credits;
		},
		maker: () => {
			return maker;
		},
	};
	const sections = about.order.map((part) => {
		if (!Object.hasOwn(content, part))
			throw new Error(`Unknown About section ${part}`);

		const heading = formatHtmlText(`${id}-${part}-heading`);

		return `<section data-part="${formatHtmlText(part)}" aria-labelledby="${heading}"><h3 id="${heading}">${label(`about.parts.${part}.title`)}</h3>${content[part]()}</section>`;
	});

	return (
		'<div class="about-sheet-body"><p class="about-tagline">' +
		label("about.tagline") +
		"</p>" +
		sections.join("\n") +
		"</div>"
	);
};
