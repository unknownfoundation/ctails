// A card names its area through the same field as the reference site.
export function renderAreaCardCaption({ area, name, escape: escapeHtml }) {
	return (
		'<span class="caption" data-caption="area" data-field="cloudsoup/index.json#areas[id=' +
		escapeHtml(area) +
		'].name"><span class="caption-text">' +
		escapeHtml(name) +
		"</span></span>"
	);
}
