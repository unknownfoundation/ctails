const comparisonMeasurements = (
	readTextBoxes,
	skip = ".visually-hidden, svg",
) => {
	const tolerance = 1;
	const fragments = (element) =>
		readTextBoxes(element, skip)
			.flatMap(({ boxes }) => boxes)
			.filter((box) => box.width && box.height);
	const outside = (boxes, bounds) =>
		boxes.some(
			(box) =>
				box.left < bounds.left - tolerance ||
				box.right > bounds.right + tolerance ||
				box.top < bounds.top - tolerance ||
				box.bottom > bounds.bottom + tolerance,
		);
	const covered = (cell, bounds) =>
		fragments(cell).some((box) => {
			const left = Math.max(box.left, bounds.left);
			const right = Math.min(box.right, bounds.right);
			const y = box.top + box.height / 2;
			if (right - left <= tolerance || y < 0 || y >= innerHeight) return false;
			return !cell.contains(document.elementFromPoint((left + right) / 2, y));
		});
	return [...document.querySelectorAll("table.comparison")].map((table) => {
		const frame = table.closest(".table-frame");
		const originalTop = scrollY;
		const style = getComputedStyle(frame);
		const stacked = getComputedStyle(table.tHead).position === "absolute";
		const headingCells = [...table.tHead.rows[0].cells].slice(1);
		const heads = stacked ? [] : headingCells.map((cell) => fragments(cell));
		const cellBoxes = [...table.querySelectorAll("tbody .type-row > *")].map(
			(cell) => [cell, fragments(cell)],
		);
		const overflows = frame.scrollWidth > frame.clientWidth + tolerance;
		// The difference includes the frame's borders. Only the remaining height can belong to a scrollbar.
		const paintedRail =
			frame.offsetHeight -
			frame.clientHeight -
			parseFloat(style.borderTopWidth) -
			parseFloat(style.borderBottomWidth);
		// The test browser runs with its scrollbars hidden, so a rail never takes layout height there. The rail the page
		// reserves is then the height its own scrollbar style gives a frame whose sideways overflow is set to scroll.
		const styledRail =
			style.overflowX === "scroll"
				? parseFloat(getComputedStyle(frame, "::-webkit-scrollbar").height) || 0
				: 0;
		const railHeight = Math.max(paintedRail, styledRail);
		const hasRail = railHeight > tolerance;
		const labelled = Boolean(
			document
				.getElementById(frame.getAttribute("aria-labelledby"))
				?.textContent.trim(),
		);
		const legacyCue =
			frame.classList.contains("scrolls") &&
			getComputedStyle(frame, "::before").content !== "none";
		const oldCue = frame.hasAttribute("data-scroll-cue") || legacyCue;
		const cue =
			overflows && hasRail && ["auto", "scroll"].includes(style.overflowX);
		const initialScroll = frame.scrollLeft;
		if (overflows)
			frame.scrollIntoView({
				block: "start",
				inline: "nearest",
				behavior: "instant",
			});
		frame.scrollLeft = frame.scrollWidth;
		const endScroll = frame.scrollLeft;
		const scrolledHeadsOutside =
			!stacked &&
			headingCells.some((cell) =>
				outside(fragments(cell), cell.getBoundingClientRect()),
			);
		const scrolledHeadsCovered =
			overflows &&
			headingCells.some((cell) => covered(cell, frame.getBoundingClientRect()));
		frame.scrollLeft = initialScroll;
		if (overflows) scrollTo({ top: originalTop, behavior: "instant" });
		return {
			name: document
				.getElementById(frame.getAttribute("aria-labelledby"))
				?.textContent.trim(),
			stacked,
			overflows,
			oldCue,
			legacyCue,
			cue,
			railHeight,
			hasRail,
			labelled,
			keyboard: frame.tabIndex === 0,
			endScroll,
			maxHeadLines: Math.max(
				0,
				...heads.map(
					(boxes) => new Set(boxes.map((box) => Math.round(box.top))).size,
				),
			),
			headsOutside: heads.some((boxes, index) =>
				outside(boxes, headingCells[index].getBoundingClientRect()),
			),
			scrolledHeadsOutside,
			scrolledHeadsCovered,
			cellsOutside: cellBoxes.some(([cell, boxes]) =>
				outside(boxes, cell.getBoundingClientRect()),
			),
			pageOverflow:
				document.documentElement.scrollWidth > innerWidth + tolerance,
			missingLabels:
				stacked &&
				[...table.querySelectorAll(".type-row td")].some(
					(cell) =>
						!cell.dataset.heading ||
						getComputedStyle(cell, "::before").content === "none",
				),
			loneIcon: [...table.querySelectorAll(".type-row th :is(svg, .out)")].some(
				(icon) =>
					!fragments(icon.closest("th")).some(
						(box) =>
							box.top < icon.getBoundingClientRect().bottom &&
							box.bottom > icon.getBoundingClientRect().top,
					),
			),
			bars: table.querySelectorAll(".track, .fill").length,
			conditions: table.querySelectorAll(".condition").length,
			misplacedCondition: [...table.querySelectorAll(".condition")].some(
				(condition) => {
					const bounds = condition.getBoundingClientRect();
					const previous =
						condition.previousElementSibling?.getBoundingClientRect();
					return !previous || bounds.top < previous.bottom - tolerance;
				},
			),
		};
	});
};

export { comparisonMeasurements };
