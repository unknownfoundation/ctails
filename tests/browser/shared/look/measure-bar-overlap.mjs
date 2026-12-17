export const inspect = (selector) => {
	const box = (element) => element.getBoundingClientRect().toJSON();
	const bar = document.querySelector(".fam");
	const balloonDisc = bar.querySelector(
		'.fam-balloon[aria-current="page"] .fam-logo',
	);
	const sheet = document.querySelector(selector);
	const { width, height } = box(bar);
	const points = [
		[width / 2, height / 2],
		[1, 1],
		[width - 1, 1],
		[1, height - 1],
		[width - 1, height - 1],
	];
	const hits = points.map(([x, y]) => document.elementFromPoint(x, y));

	// Native modality prevents the bar and its links from entering pointer hit testing.
	// The frame comparison checks that the pixels behind those points are still the bar.
	return {
		bar: box(bar),
		barPosition: getComputedStyle(bar).position,
		balloonDisc: balloonDisc ? box(balloonDisc) : null,
		window: sheet?.checkVisibility() ? box(sheet) : null,
		viewport: [innerWidth, innerHeight],
		scroll: scrollY,
		pageOverflow: getComputedStyle(document.documentElement).overflowY,
		clear: hits.map(
			(hit) =>
				hit &&
				(bar.contains(hit) ||
					hit === document.documentElement ||
					hit === document.body),
		),
		backdrop: sheet?.matches(":modal")
			? getComputedStyle(sheet, "::backdrop").top
			: null,
	};
};
