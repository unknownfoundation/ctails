export const buildSearchGroup = ({
	area,
	fragments,
	hitCount,
	pageDocument,
}) => {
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
	for (const fragment of fragments) {
		list.appendChild(fragment);
	}
	section.append(headingRow, list);
	return section;
};
