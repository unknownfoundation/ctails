// The accessibility review's 1280 × 900 viewport at 200% zoom.
export const ZOOM_VIEW = ["640", 640, 450];

// The locale's search label and field are outside the data-field measure.
export const checkSearchField = (doc) => {
	const finder = doc.querySelector("#finder");
	const field = doc.querySelector("#finder #find-input");
	if (!(finder && field))
		return { read: 0, findings: ["no search field to measure"] };
	const gutter = finder.getBoundingClientRect();
	const { left, right } = field.getBoundingClientRect();
	const fits = left >= gutter.left && right <= gutter.right && right > left;
	return {
		read: 1,
		findings: fits
			? []
			: [
					"search field at " +
						left +
						".." +
						right +
						" outside finder " +
						gutter.left +
						".." +
						gutter.right,
				],
	};
};

export const checkEntrySpacing = (doc, address) => {
	const findings = [];
	let read = 0;
	const TOLERANCE = 0.05;
	const ENTRY_HEAD_FIELDS = 3;
	const ENTRY_LINKS = 4;
	const PERIOD_TILES = 5;
	const boxesOf = (elements) => {
		return [...elements].flatMap((element) => {
			const box = element.getBoundingClientRect();
			return element.getClientRects().length &&
				getComputedStyle(element).visibility === "visible" &&
				box.right > box.left &&
				box.bottom > box.top
				? [box]
				: [];
		});
	};
	const compare = (actual, expected, label) => {
		read++;
		if (
			!Number.isFinite(expected) ||
			expected <= 0 ||
			Math.abs(actual - expected) > TOLERANCE
		) {
			findings.push(`${label}: ${actual}px, expected ${expected}px`);
		}
	};
	const checkOverlaps = (boxes, label) => {
		for (const [index, box] of boxes.entries()) {
			if (
				boxes
					.slice(index + 1)
					.some(
						(other) =>
							Math.min(box.right, other.right) -
								Math.max(box.left, other.left) >
								TOLERANCE &&
							Math.min(box.bottom, other.bottom) -
								Math.max(box.top, other.top) >
								TOLERANCE,
					)
			) {
				findings.push(`${label}: overlapping boxes at item ${index + 1}`);
			}
		}
	};
	const compareGaps = ({ boxes, start, end, expected, label }) => {
		const ordered = [...boxes].sort(
			(first, second) => first[start] - second[start],
		);
		for (let index = 1; index < ordered.length; index++)
			compare(ordered[index][start] - ordered[index - 1][end], expected, label);
	};
	const compareGroup = (group, boxes, label) => {
		const style = getComputedStyle(group);
		const rows = [];
		for (const box of [...boxes].sort(
			(first, second) => first.top - second.top,
		)) {
			const row = rows.at(-1);
			if (!row || box.top >= row.bottom - TOLERANCE)
				rows.push({ top: box.top, bottom: box.bottom, boxes: [box] });
			else {
				row.bottom = Math.max(row.bottom, box.bottom);
				row.boxes.push(box);
			}
		}
		compareGaps({
			boxes: rows,
			start: "top",
			end: "bottom",
			expected: parseFloat(style.rowGap),
			label,
		});
		for (const row of rows)
			compareGaps({
				boxes: row.boxes,
				start: "left",
				end: "right",
				expected: parseFloat(style.columnGap),
				label,
			});
	};
	const checkGroup = ({ group, boxes, count, label }) => {
		if (boxes.length !== count)
			findings.push(
				`${label}: expected ${count} visible boxes, found ${boxes.length}`,
			);
		if (!group) return;
		checkOverlaps(boxes, label);
		const before = read;
		compareGroup(group, boxes, label);
		if (read - before !== count - 1)
			findings.push(
				`${label}: expected ${count - 1} gaps, measured ${read - before}`,
			);
	};
	if (!address) {
		const before = read;
		for (const rows of doc.querySelectorAll(".rows")) {
			const boxes = boxesOf(rows.children);
			checkOverlaps(boxes, "entry tiles");
			compareGaps({
				boxes,
				start: "top",
				end: "bottom",
				expected: parseFloat(getComputedStyle(rows).rowGap),
				label: "entry tiles",
			});
		}
		if (read === before)
			findings.push("entry tiles: no visible gap to measure");
		const periods = doc.querySelector(".ends-bar");
		checkGroup({
			group: periods,
			boxes: boxesOf(periods?.children ?? []),
			count: PERIOD_TILES,
			label: "period tiles",
		});
	}
	const checkEntryHead = () => {
		if (address === "#qldb") {
			const head = doc.querySelector("#qldb .row-head");
			const boxes = boxesOf(
				head?.querySelectorAll(".row-name, .row-when, .row-move") ?? [],
			);
			const label = "entry head";
			if (boxes.length !== ENTRY_HEAD_FIELDS)
				findings.push(
					`${label}: expected three visible fields, found ${boxes.length}`,
				);
			if (head) {
				checkOverlaps(boxes, label);
				const style = getComputedStyle(head);
				const before = read;
				if (style.display === "grid")
					compareGaps({
						boxes,
						start: "left",
						end: "right",
						expected: parseFloat(style.columnGap),
						label,
					});
				else
					compareGaps({
						boxes,
						start: "top",
						end: "bottom",
						expected: parseFloat(
							getComputedStyle(head.querySelector(".row-main")).rowGap,
						),
						label,
					});
				if (read - before !== ENTRY_HEAD_FIELDS - 1)
					findings.push(
						`${label}: expected two gaps, measured ${read - before}`,
					);
			}
		}
	};
	checkEntryHead();
	if (address === "#snowball-edge") {
		const card = doc.querySelector("#snowball-edge .card");
		const anchors = card?.querySelectorAll("a[href]") ?? [];
		const group = card?.querySelector(".source-links");
		const grouped = group?.querySelectorAll("a[href]") ?? [];
		if (anchors.length !== grouped.length)
			findings.push("entry links: expected all links inside the source group");
		checkGroup({
			group,
			boxes: boxesOf(grouped),
			count: ENTRY_LINKS,
			label: "entry links",
		});
	}
	return { read, findings };
};
