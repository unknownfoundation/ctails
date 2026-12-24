// Read the actual hit recipient, since an emulated touch may snap to a nearby link.
export const SOURCE_EDGE_SAMPLE = 21;

const SOURCE_FACE_HEIGHT = 32;

export const readSourceTargets = (selector, reach) => {
	const links = [...document.querySelectorAll(selector)].filter((link) =>
		link.checkVisibility(),
	);
	const name = (link) => link?.textContent.trim() ?? null;
	return links.map((link) => {
		link.scrollIntoView({ block: "center", behavior: "instant" });
		const { left, top, width, height } = link.getBoundingClientRect();
		const x = left + width / 2;
		const y = top + height / 2;
		return {
			label: name(link),
			height,
			hits: [-reach, 0, reach].map((offset) =>
				name(document.elementFromPoint(x, y + offset)?.closest("a, button")),
			),
		};
	});
};

export const expectedSourceTargets = (labels, height = SOURCE_FACE_HEIGHT) => {
	return labels.map((label) => ({
		label,
		height,
		hits: [label, label, label],
	}));
};
