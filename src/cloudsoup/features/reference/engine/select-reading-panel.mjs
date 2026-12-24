// The reading line sits one quarter of the visible page below the tabs, subject to their minimum gap.
const FOLLOW_SHARE = 0.25;

export const calculatePanelReadingLine = (top, viewportHeight, minimumGap) => {
	return top + Math.max(minimumGap, (viewportHeight - top) * FOLLOW_SHARE);
};

export const resolveReadingPanel = ({
	panels,
	line,
	targetPanel,
	targetBounds,
	top,
	viewportHeight,
	gap,
	atEnd,
}) => {
	if (
		targetPanel &&
		targetBounds.top >= top - gap &&
		targetBounds.top < viewportHeight
	)
		return targetPanel;
	for (const { panel, bounds } of panels) {
		if (bounds.top <= line && bounds.bottom > line) return panel;
	}
	return atEnd;
};
