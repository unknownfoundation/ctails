// Keep the break at the boundary between address path and filename.
import { renderSourceLink } from "../../../../shared/sources/source-links.mjs";

// Break the label at path and filename boundaries before allowing an overlong word to split.
const addressBreak = /(?<=[/._?&=#])/;

const renderAddressText = (label, formatHtmlText) => {
	const parts = label.split(addressBreak);
	return `<span class="source-address">${parts.map(formatHtmlText).join("<wbr>")}</span>`;
};

export const renderSourceAddress = ({
	address,
	word,
	escape: formatHtmlText,
	hrefRef: addressReference,
}) => {
	return renderSourceLink({
		source: { address, name: address },
		address,
		word,
		escape: formatHtmlText,
		hrefRef: addressReference,
		className: "source-list-link",
		renderText: renderAddressText,
	});
};
