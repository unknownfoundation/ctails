// The addressed entry carries its group's head and meaning into its card.
export const readContextGroup = (target) => target.dataset.group;
export const readSectionId = (section) => section.id;

export function readSectionContext(section, group) {
	return {
		group,
		title: section.querySelector(".section-head h2").textContent.trim(),
		meaning: section.querySelector(".section-meaning").textContent.trim(),
	};
}

export function paintEntryContext(target, { group, title, meaning }) {
	target.querySelector(".entry-context-title").textContent = title;
	target.querySelector(".entry-context-meaning").textContent = meaning;
	target.dataset.group = group;
}

export function paintEntryParentsOpen(row) {
	for (
		let parent = row.parentElement.closest("details");
		parent;
		parent = parent.parentElement.closest("details")
	)
		parent.open = true;
}

export function paintEntryContextPlacement(target, row) {
	row.querySelector(".card").prepend(target);
	target.hidden = false;
}

export const paintEntryContextHidden = (target) => {
	target.hidden = true;
};
