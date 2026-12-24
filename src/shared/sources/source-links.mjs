// Source rows place the family web search after the citations when the view supplies one.
import { NEW_TAB_ATTRIBUTES } from "../markup/link-target.mjs";
import { buildSourceLinkName } from "./source-policy.mjs";

export const SOURCE_MARK =
	'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13 5h6v6m0-6-8 8m7 0v6H5V6h6"/></svg>';

const renderSourceText = (
	{ renderText, visible, key, labelFill, source },
	formatHtmlText,
) => {
	if (renderText) return renderText(visible, formatHtmlText);
	const attributes = [];
	if (key) {
		attributes.push(` data-label="${formatHtmlText(key)}"`);
		if (labelFill !== null) attributes.push(` data-label-fill="${labelFill}"`);
	} else if (source.ref) {
		attributes.push(` data-field="${formatHtmlText(source.ref)}"`);
	}
	return `<span${attributes.join("")}>${formatHtmlText(visible)}</span>`;
};

export const renderSourceLink = ({
	source,
	className,
	key,
	word,
	escape: formatHtmlText,
	nameRef: nameReference,
	hrefRef: addressReference,
	renderText,
	address,
}) => {
	const name = buildSourceLinkName({
		source,
		key,
		word,
		escape: formatHtmlText,
	});
	if (name === null) return "";
	const { visible, labelFill, label } = name;
	const text = renderSourceText(
		{ renderText, visible, key, labelFill, source },
		formatHtmlText,
	);
	const provenance = source.standsOn
		? ` data-stands-on="${formatHtmlText(source.standsOn)}"`
		: "";
	const nameField = nameReference
		? ` data-field-aria="${formatHtmlText(nameReference)}"`
		: "";
	const addressLabel =
		className === "source-list-link" ? ' data-address-path="full"' : "";
	const addressField = addressReference
		? ` data-link-address-field="${formatHtmlText(addressReference)}"`
		: "";

	return `<a class="${className}"${addressLabel}${addressField} href="${formatHtmlText(address)}"${NEW_TAB_ATTRIBUTES} aria-label="${formatHtmlText(label)}"${provenance}${nameField}>${text}${SOURCE_MARK}</a>`;
};

export const renderNamedSourceLink = ({
	source,
	address,
	word,
	escape: formatHtmlText,
	hrefRef: addressReference,
}) => {
	return renderSourceLink({
		source,
		key: source.label,
		address,
		word,
		escape: formatHtmlText,
		nameRef: source.nameRef,
		hrefRef: addressReference,
		className: "source-link",
	});
};

export const renderSourceGroup = (
	markup,
	{ tag = "span", variant = "" } = {},
) => `<${tag} class="source-links${variant}">${markup}</${tag}>`;

export const renderSourceLinks = ({
	sources,
	webSearch,
	compact: isCompact = false,
	large: isLarge = false,
	word,
	escape: formatHtmlText,
}) => {
	const links = [];

	for (const { source, key, address } of sources) {
		const link = renderSourceLink({
			source,
			key,
			address,
			word,
			escape: formatHtmlText,
			nameRef: source.nameRef,
			className: "source-link",
		});
		if (link) links.push(link);
	}

	const sourcesDrawn = links.length;

	if (webSearch) links.push(webSearch);

	const hasCompactSearch = isCompact && links.length > sourcesDrawn;
	const compactVariant = hasCompactSearch ? " source-links-compact" : "";
	const variant = isLarge ? " source-links-large" : compactVariant;

	return links.length
		? renderSourceGroup(links.join(""), { tag: "div", variant })
		: "";
};
