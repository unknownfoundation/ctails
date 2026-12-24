// List every source once, in the order in which the card first uses it.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceAddress } from "../../../../shared/sources/render-source-address.mjs";
import { renderDetailSection } from "./section.mjs";

export function createSourceList({
	buildDomId,
	renderLabelledWord,
	readRawWord,
	prepareSourceList,
}) {
	function renderSourceList(
		addresses,
		cardId,
		{ pricing = null, costId = null } = {},
	) {
		const pages = prepareSourceList(addresses, pricing, costId);
		if (!pages.length) return "";
		const rows = pages.map(({ address, costId: targetId, hrefRef }) => {
			const target = targetId
				? ` id="${formatHtmlText(targetId)}" data-kind="cost"`
				: "";
			return `<li${target}>${renderSourceAddress({ address, isFullAddress: true, word: readRawWord, escape: formatHtmlText, hrefRef })}</li>`;
		});
		return renderDetailSection({
			id: buildDomId(cardId, "sources"),
			title: renderLabelledWord("source.pages"),
			heading: "h2",
			attrs: ' class="sec source-list"',
			body: `<ol role="list">${rows.join("")}</ol>`,
		});
	}

	return { renderSourceList };
}
