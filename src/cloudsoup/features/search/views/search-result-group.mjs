// The build escapes every row and writes its addresses relative to the site's home page.
const finalPathSegmentPattern = /[^/]+$/;
const absoluteAddressOrFragmentPattern = /^(?:[a-z]+:|#)/i;
export function renderResultFragment(html, pageDocument, drop) {
	const template = pageDocument.createElement("template");
	template.innerHTML = html;
	const homePath = drop.dataset.home.replace(finalPathSegmentPattern, "");
	for (const element of Array.prototype.slice.call(
		template.content.querySelectorAll("[href], [src]"),
	)) {
		const attributeName = element.hasAttribute("src") ? "src" : "href";
		const path = element.getAttribute(attributeName);
		if (!absoluteAddressOrFragmentPattern.test(path))
			element.setAttribute(attributeName, homePath + path);
	}
	return template.content;
}

export function renderSearchGroup({
	area,
	hits,
	hitCount,
	pageDocument,
	drop,
}) {
	const section = pageDocument.createElement("section"),
		headingRow = pageDocument.createElement("div"),
		mark = pageDocument.createElement("span");
	const label = pageDocument.createElement("h2"),
		count = pageDocument.createElement("span"),
		list = pageDocument.createElement("ul");
	section.className = "result-area";
	section.dataset.cycle = area.cycle;
	label.id = area.headingId;
	headingRow.className = "result-head";
	section.setAttribute("aria-labelledby", label.id);
	mark.className = "cycle-mark";
	mark.setAttribute("aria-hidden", "true");
	label.className = "result-area-name";
	label.dataset.field = area.name.ref;
	label.textContent = area.name.text;
	count.className = "result-count";
	count.textContent = hitCount;
	headingRow.append(mark, label, count);
	list.className = "results";
	for (const card of hits) {
		list.appendChild(renderResultFragment(card.html, pageDocument, drop));
	}
	section.append(headingRow, list);
	return section;
}
