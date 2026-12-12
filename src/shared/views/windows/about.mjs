// The reading order and framing are shared. Each product supplies its marked words and credits.
import { escapeHtml } from "../../lib/escape.mjs";

export function renderAboutBody({
	id = "about",
	about,
	product,
	label,
	description,
	facts = "",
	privacy = "",
	credits = "",
	maker,
	used: _used,
}) {
	const paragraph = (part, key, attrs = "") =>
		`<p${attrs}>${label("about.parts." + part + "." + key)}</p>`;
	const content = {
		what: () => description ?? paragraph("what", product),
		facts: () =>
			product === "cloudsunset"
				? paragraph("facts", "cloudsunsetSources") +
					paragraph("facts", product) +
					facts
				: paragraph("facts", "text") + facts,
		privacy: () => paragraph("privacy", "text") + privacy,
		unofficial: () =>
			paragraph("unofficial", "text", ' data-notice="unofficial"'),
		licences: () => credits,
		maker: () => maker,
	};
	const sections = about.order.map((part) => {
		if (!Object.hasOwn(content, part))
			throw new Error("Unknown About section " + part);
		const heading = escapeHtml(id + "-" + part + "-heading");
		return `<section data-part="${escapeHtml(part)}" aria-labelledby="${heading}"><h3 id="${heading}">${label("about.parts." + part + ".title")}</h3>${content[part]()}</section>`;
	});
	return (
		'<div class="about-sheet-body"><p class="about-tagline">' +
		label("about.tagline") +
		"</p>" +
		sections.join("\n") +
		"</div>"
	);
}
