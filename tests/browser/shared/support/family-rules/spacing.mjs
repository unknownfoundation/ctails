// Compare gaps and heights from rectangles in a list or a visual row of direct controls.

const HORIZONTAL = Object.freeze(["left", "right"]);

const VERTICAL = Object.freeze(["top", "bottom"]);

const shareTrack = (first, second, [start, end]) => {
	return (
		Math.min(first[end], second[end]) > Math.max(first[start], second[start])
	);
};

const visualTracks = (children, axis) => {
	const [start] = axis;
	const tracks = [];
	for (const child of [...children].sort(
		(first, second) => first.box[start] - second.box[start],
	)) {
		const track = tracks.find((members) =>
			members.every((member) => shareTrack(member.box, child.box, axis)),
		);
		if (track) track.push(child);
		else tracks.push([child]);
	}
	return tracks;
};

const gapsBetween = (children, [start, end]) => {
	const ordered = [...children].sort(
		(first, second) => first.box[start] - second.box[start],
	);
	return ordered.slice(1).map((child, index) => {
		const previous = ordered[index];
		return {
			from: previous.selector,
			to: child.selector,
			gap: child.box[start] - previous.box[end],
			endsAt: child.box[end],
		};
	});
};

const varies = (values, tolerance) => {
	return (
		values.length > 1 && Math.max(...values) - Math.min(...values) > tolerance
	);
};

// A group pushed to the far end of its container by the free space is a separation, not a gap of the row.
const withoutPushedGroupGap = (gaps, containerEnd, tolerance) => {
	if (containerEnd === undefined || gaps.length < 2) return gaps;
	const widest = gaps.reduce((most, entry) =>
		entry.gap > most.gap ? entry : most,
	);
	const isPushed = gaps.at(-1).endsAt >= containerEnd - tolerance;
	return isPushed ? gaps.filter((entry) => entry !== widest) : gaps;
};

// Words that run on from line to line have no row of their own, a caption is one unit with its control, a rotated
// card's rectangle is the box that holds it, not the card, and an item set out of the flow is no part of the row.
const isLaidOutAsPart = (child) => {
	return !(
		child.inline ||
		child.caption ||
		child.transformed ||
		child.outOfFlow
	);
};

const findListSpacing = (
	{ selector, children: members, bounds },
	tolerance,
) => {
	const children = members.filter(isLaidOutAsPart);
	if (children.length < 2) return [];
	const rows = visualTracks(children, VERTICAL);
	const columns = visualTracks(children, HORIZONTAL);
	const horizontal = rows.flatMap((row) =>
		withoutPushedGroupGap(
			gapsBetween(row, HORIZONTAL),
			bounds?.right,
			tolerance,
		),
	);
	// Wrapped cards can have different column alignments, but their row edges still define a vertical gap.
	const bands = rows.map((row) => ({
		selector: row[0].selector,
		box: {
			top: Math.min(...row.map((child) => child.box.top)),
			bottom: Math.max(...row.map((child) => child.box.bottom)),
		},
	}));
	const vertical =
		columns.length === 1
			? gapsBetween(children, VERTICAL)
			: gapsBetween(bands, VERTICAL);
	return [
		["horizontal", horizontal],
		["vertical", vertical],
	].flatMap(([axis, gaps]) =>
		varies(
			gaps.map((entry) => entry.gap),
			tolerance,
		)
			? [{ rule: "G8", selector, detail: { axis, gaps } }]
			: [],
	);
};

const findRowSpacing = ({ selector, children: members, bounds }, tolerance) => {
	return visualTracks(members.filter(isLaidOutAsPart), VERTICAL).flatMap(
		(row) => {
			const gaps = withoutPushedGroupGap(
				gapsBetween(row, HORIZONTAL),
				bounds?.right,
				tolerance,
			);
			const heights = row.map(({ selector: targetSelector, box }) => ({
				selector: targetSelector,
				height: box.bottom - box.top,
			}));
			const findings = [];
			if (
				varies(
					gaps.map((entry) => entry.gap),
					tolerance,
				)
			)
				findings.push({ rule: "G8", selector, detail: { gaps } });
			if (
				varies(
					heights.map((entry) => entry.height),
					tolerance,
				)
			)
				findings.push({ rule: "G8", selector, detail: { heights } });
			return findings;
		},
	);
};

export const findSpacingFindings = (
	{ lists, rows, headingGaps = [] },
	tolerance,
) => {
	return [
		...lists.flatMap((list) => findListSpacing(list, tolerance)),
		...rows.flatMap((row) => findRowSpacing(row, tolerance)),
		...headingGaps.flatMap(({ selector, gaps }) =>
			varies(
				gaps.map(({ gap }) => gap),
				tolerance,
			)
				? [{ rule: "equal-heading-gaps", selector, detail: { gaps } }]
				: [],
		),
	];
};
