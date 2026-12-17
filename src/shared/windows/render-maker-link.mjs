// The named Foundation link in every product's About.
export const renderMakerLink = (address, label, renderNewTabLink) => {
	return `<p>${renderNewTabLink(address, label("common.maker"))}</p>`;
};
