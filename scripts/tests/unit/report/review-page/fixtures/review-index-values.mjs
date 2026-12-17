export const preparePair = (number) => ({
	id: "pair-" + number,
	runner: "frames",
	site: "cloudsoup",
	state: "index",
	step: "frame 1",
	width: 360,
	kind: "difference",
	detail: "Visible change",
	a: `pair-${number}-A.png`,
	b: `pair-${number}-B.png`,
	highlight: `pair-${number}-diff.png`,
	sizeA: [360, 740],
	sizeB: [360, 740],
	pixels: 24,
	box: { x0: 0, y0: 0, x1: 5, y1: 5 },
	signature: "f".repeat(64),
});

export const prepareReviewIndex = (pairs = [preparePair(1)]) => ({
	version: 1,
	run: "prepared-review",
	limit: 10000,
	bytes: 400,
	omitted: 0,
	pairs,
});
