// About sections follow the family order while allowing product-specific paragraphs and credits.
import { formatHtmlText } from "../markup/escape.mjs";
import { ABOUT_SHEET_ID } from "../consts/window-state.mjs";

export const renderAboutBody = ({
	id = ABOUT_SHEET_ID,
	about,
	product,
	label,
	description,
	factWordKeys = ["text"],
	facts = "",
	privacy = "",
	credits = "",
	maker,
	plainNotices = false,
}) => {
	const renderParagraph = (part, key, attributes = "") =>
		`<p${attributes}>${label(`about.parts.${part}.${key}`)}</p>`;
	const content = {
		what: () => {
			return description ?? renderParagraph("what", product);
		},
		facts: () => {
			return (
				factWordKeys.map((key) => renderParagraph("facts", key)).join("") +
				facts
			);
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
	const parts = plainNotices
		? about.order.filter((part) => part === "unofficial" || part === "licences")
		: about.order;
	const sections = parts.map((part) => {
		const heading = formatHtmlText(`${id}-${part}-heading`);

		const headingTag = plainNotices ? "h2" : "h3";
		const partMark = plainNotices ? "" : ` data-part="${formatHtmlText(part)}"`;
		return `<section${partMark} aria-labelledby="${heading}"><${headingTag} id="${heading}">${label(`about.parts.${part}.title`)}</${headingTag}>${content[part]()}</section>`;
	});

	if (plainNotices)
		return (
			'<div class="about-sheet-body rules-notices">' +
			sections.join("\n") +
			"</div>"
		);
	return (
		'<div class="about-sheet-body"><p class="about-tagline">' +
		label("about.tagline") +
		"</p>" +
		sections.join("\n") +
		"</div>"
	);
};
