// Keep the break at the boundary between address path and filename.
import { resolveSourcePageAddress } from "../../lib/source-addresses.mjs";
import { buildSourceAddressLabel } from "../../lib/source-address-label.mjs";
import { renderSourceLink } from "./source-links.mjs";

// Break the label at path and filename boundaries before allowing an overlong word to split.
function renderAddressText(label, escapeHtml) {
	const ellipsis = label.indexOf("…/");
	if (/^https?:\/\//.test(label)) {
		const parts = label.split(/(?<=[/._?&=#])/);
		return `<span class="source-address">${parts.map(escapeHtml).join("<wbr>")}</span>`;
	}
	const split = ellipsis < 0 ? label.indexOf("/") + 1 : ellipsis + "…/".length;
	const prefix = label.slice(0, split);
	const tail = label.slice(split);
	const parts = tail.split(/(?<=[._/])|(?<=[a-z0-9])(?=[A-Z])/);
	const tailMarkup = parts.map(escapeHtml).join("<wbr>");
	const tailBreak = tail ? '<br class="source-address-break">' : "";
	return `<span class="source-address"><span class="source-address-prefix">${escapeHtml(prefix)}</span>${tailBreak}<span class="source-address-tail">${tailMarkup}</span></span>`;
}

export function renderSourceAddress({
	address,
	peerAddresses,
	isFullAddress = false,
	word,
	escape: escapeHtml,
	hrefRef,
}) {
	const name = isFullAddress
		? resolveSourcePageAddress(address)
		: buildSourceAddressLabel(address, peerAddresses);
	return renderSourceLink({
		source: { address, name, isFullAddress },
		word,
		escape: escapeHtml,
		hrefRef,
		className: "source-list-link",
		renderText: renderAddressText,
	});
}
