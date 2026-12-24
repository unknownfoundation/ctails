// Source rows place the family web search after the citations when the view supplies one.
import { NEW_TAB_ATTRIBUTES } from "../markup/link-target.mjs";
import {
	resolveSourcePageAddress,
	requireSourceAddress,
} from "./source-addresses.mjs";
import {
	buildSourceLinkName,
	listAnswerSources,
	listDistinctSourcePages,
} from "./source-policy.mjs";

export const SOURCE_MARK =
	// biome-ignore lint/security/noSecrets: The numbers are the geometry of the public outgoing-link symbol.
	'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13 5h6v6m0-6-8 8m7 0v6H5V6h6"/></svg>';

const renderSourceText = (
	{ className, renderText, visible, key, labelFill, source },
	formatHtmlText,
) => {
	if (className === "section-source") return "";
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
}) => {
	const { visible, labelFill, label } = buildSourceLinkName({
		source,
		key,
		word,
		escape: formatHtmlText,
	});
	const text = renderSourceText(
		{ className, renderText, visible, key, labelFill, source },
		formatHtmlText,
	);
	const provenance = source.standsOn
		? ` data-stands-on="${formatHtmlText(source.standsOn)}"`
		: "";
	const nameField = nameReference
		? ` data-field-aria="${formatHtmlText(nameReference)}"`
		: "";
	const markLabel =
		className === "section-source" && key
			? ` data-label-aria="${formatHtmlText(key)}"`
			: "";
	const addressKind = source.isFullAddress ? '="full"' : "";
	const addressLabel =
		className === "source-list-link" ? ` data-address-path${addressKind}` : "";
	const addressField = addressReference
		? ` data-link-address-field="${formatHtmlText(addressReference)}"`
		: "";

	return `<a class="${className}"${addressLabel}${markLabel}${addressField} href="${formatHtmlText(resolveSourcePageAddress(requireSourceAddress(source.address)))}"${NEW_TAB_ATTRIBUTES} aria-label="${formatHtmlText(label)}"${provenance}${nameField}>${text}${SOURCE_MARK}</a>`;
};

const renderSourceMark = ({ source, word, escape: formatHtmlText }) => {
	return renderSourceLink({
		source,
		key: source.label,
		word,
		escape: formatHtmlText,
		nameRef: source.nameRef,
		className: "section-source",
	});
};

export const renderNamedSourceLink = ({
	source,
	word,
	escape: formatHtmlText,
}) => {
	return renderSourceLink({
		source,
		key: source.label,
		word,
		escape: formatHtmlText,
		nameRef: source.nameRef,
		className: "source-link",
	});
};

export const renderSourceLinks = ({
	cards = [],
	namedCards: shouldNameCards = cards.length > 1,
	awsPage,
	announcement,
	migrationGuide,
	webSearch,
	compact: isCompact = false,
	large: isLarge = false,
	word,
	escape: formatHtmlText,
}) => {
	const sources = listAnswerSources({
		cards,
		namedCards: shouldNameCards,
		awsPage,
		announcement,
		migrationGuide,
	});
	const links = [];

	for (const [source, key] of sources) {
		links.push(
			renderSourceLink({
				source,
				key,
				word,
				escape: formatHtmlText,
				nameRef: source.nameRef,
				className: "source-link",
			}),
		);
	}

	const sourcesDrawn = links.length;

	if (webSearch) links.push(webSearch);

	const hasCompactSearch = isCompact && links.length > sourcesDrawn;
	const compactVariant = hasCompactSearch ? " source-links-compact" : "";
	const variant = isLarge ? " source-links-large" : compactVariant;

	return links.length
		? `<div class="source-links${variant}">${links.join("")}</div>`
		: "";
};

export const renderSectionSources = ({
	pages,
	word,
	escape: formatHtmlText,
}) => {
	const links = [...listDistinctSourcePages(pages)].map((source) =>
		renderSourceMark({ source, word, escape: formatHtmlText }),
	);

	return links.length
		? `<span class="section-source-links">${links.join("")}</span>`
		: "";
};
