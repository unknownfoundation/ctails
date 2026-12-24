// List every source once, in the order in which the card first uses it.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceAddress } from "../../../../shared/sources/render-source-address.mjs";
import { renderDetailSection } from "./section.mjs";

export function buildSourceListView({
	buildDomId,
	renderLabelledWord,
	readRawWord,
	buildSourceList,
}) {
	function renderSourceList(
		addresses,
		cardId,
		{ pricing = null, costId = null } = {},
	) {
		const pages = buildSourceList(addresses, pricing, costId);
		if (!pages.length) return "";
		const rows = pages.map(
			({ address, costId: targetId, hrefRef: addressReference }) => {
				const target = targetId
					? ` id="${formatHtmlText(targetId)}" data-kind="cost"`
					: "";
				return `<li${target}>${renderSourceAddress({ address, isFullAddress: true, word: readRawWord, escape: formatHtmlText, hrefRef: addressReference })}</li>`;
			},
		);
		return renderDetailSection({
			id: buildDomId(cardId, "sources"),
			title: renderLabelledWord("source.pages"),
			heading: "h2",
			attrs: ' class="section source-list"',
			body: `<ol role="list">${rows.join("")}</ol>`,
		});
	}

	return { renderSourceList };
}
