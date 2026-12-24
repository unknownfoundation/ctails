// Keep the break at the boundary between address path and filename.
import { buildSourceAddressLabel } from "./build-source-address-label.mjs";
import { renderSourceLink } from "./source-links.mjs";

// Break the label at path and filename boundaries before allowing an overlong word to split.
const webScheme = /^https?:\/\//;
const addressBreak = /(?<=[/._?&=#])/;
const addressNameBreak = /(?<=[._/])|(?<=[a-z0-9])(?=[A-Z])/;
const renderAddressText = (label, formatHtmlText) => {
	const ellipsis = label.indexOf("…/");

	if (webScheme.test(label)) {
		const parts = label.split(addressBreak);

		return `<span class="source-address">${parts.map(formatHtmlText).join("<wbr>")}</span>`;
	}

	const split = ellipsis < 0 ? label.indexOf("/") + 1 : ellipsis + "…/".length;
	const prefix = label.slice(0, split);
	const tail = label.slice(split);
	const parts = tail.split(addressNameBreak);
	const tailMarkup = parts.map(formatHtmlText).join("<wbr>");
	const tailBreak = tail ? '<br class="source-address-break">' : "";

	return `<span class="source-address"><span class="source-address-prefix">${formatHtmlText(prefix)}</span>${tailBreak}<span class="source-address-tail">${tailMarkup}</span></span>`;
};

export const renderSourceAddress = ({
	address,
	peerAddresses,
	isFullAddress = false,
	word,
	escape: formatHtmlText,
	hrefRef: addressReference,
}) => {
	const name = buildSourceAddressLabel(address, peerAddresses, isFullAddress);

	return renderSourceLink({
		source: { address, name, isFullAddress },
		word,
		escape: formatHtmlText,
		hrefRef: addressReference,
		className: "source-list-link",
		renderText: renderAddressText,
	});
};
