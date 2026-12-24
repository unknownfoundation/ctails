// A card names its area through the same field as the reference site.
export const renderAreaCardCaption = ({
	area,
	name,
	escape: formatHtmlText,
}) => {
	return (
		'<span class="caption" data-caption="area" data-field="cloudsoup/index.json#areas[id=' +
		formatHtmlText(area) +
		'].name"><span class="caption-text">' +
		formatHtmlText(name) +
		"</span></span>"
	);
};
