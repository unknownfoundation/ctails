// Register geometry and navigation at phone and desktop sizes.
import assert from "node:assert/strict";

const TOLERANCE = 1;

const SCHEDULE_COUNT = 4;

const TITLE_GAP = 12;

const STACK_GAP = 24;

const WIDE_HEAD = 1024;

const ENTRY_STATES = new Set([
	"#amazon-chime",
	"#snowball-edge",
	"#fsx-file-gateway",
	"#data-pipeline",
]);

const SCHEDULE_STATE = "#lambda-nodejs22-x";

const readFinder = () => {
	const box = (selector) =>
		document.querySelector(selector).getBoundingClientRect();
	const search = box("#finder");
	return {
		filters: [
			...document.querySelectorAll("#finder nav a, #finder [data-jump]"),
		].map((link) => link.textContent.trim()),
		fields: document.querySelectorAll("#finder input[type=search]").length,
		afterKey: search.top >= box(".soon-key").bottom,
		beforeList: search.bottom <= box("#register").top,
	};
};

const readSearchColumn = () => {
	const finder = document.getElementById("finder");
	const controls = [
		...finder.querySelectorAll(
			"a[href], button, input, select, textarea, [role=button], [role=link]",
		),
	].filter((control) => control.checkVisibility({ visibilityProperty: true }));
	const field = controls.find((control) =>
		control.matches("input[type=search]"),
	);
	const list = document.querySelector(".section-ends > .section-body");
	const box = (element) => {
		const { left, right, top, bottom, width } = element.getBoundingClientRect();
		return { left, right, top, bottom, width };
	};
	return {
		controls: controls.map((control) => control.id || control.localName),
		field: field ? box(field) : null,
		list: box(list),
	};
};

const readEntryLinks = (hash) => {
	const card = document.querySelector(`${hash} .card`);
	const bounds = card.getBoundingClientRect();
	const list = card.querySelector(".source-links");
	const naturalList = list.cloneNode(true);
	naturalList.style.cssText =
		"position:absolute;visibility:hidden;inline-size:max-content;max-inline-size:none;flex-wrap:nowrap";
	list.after(naturalList);
	const widths = [...naturalList.children].map(
		(item) => item.getBoundingClientRect().width,
	);
	naturalList.remove();
	const links = [...list.children].map((item, index) => {
		const link = item.querySelector(".source-link");
		const { top, left, right, width, height } = link.getBoundingClientRect();
		const label = link.querySelector("span");
		const range = document.createRange();
		range.selectNodeContents(label);
		const lines = [...range.getClientRects()];
		return {
			label: label.textContent,
			row: item.getBoundingClientRect().top,
			left,
			right,
			width,
			natural: widths[index],
			inRightColumn: left >= bounds.left + bounds.width / 2,
			fits:
				left >= bounds.left &&
				right <= bounds.right &&
				lines.length === 1 &&
				lines.every(
					(line) =>
						line.left >= left &&
						line.right <= right &&
						line.top >= top &&
						line.bottom <= top + height,
				),
		};
	});
	return {
		links,
		available: list.getBoundingClientRect().width,
		gap: parseFloat(getComputedStyle(list).columnGap),
	};
};

const readScheduleLinks = () => {
	return [...document.querySelectorAll(".section-lists .source-link")].map(
		(link) => {
			const { left, top, width, height } = link.getBoundingClientRect();
			const tileWidth = link.parentElement.getBoundingClientRect().width;
			const label = link.querySelector("span");
			const range = document.createRange();
			range.selectNodeContents(label);
			const lines = [...range.getClientRects()];
			return {
				label: label.textContent,
				left,
				top,
				width,
				tileWidth,
				height,
				lines: lines.length,
				fits: lines.every(
					(line) =>
						line.left >= left &&
						line.right <= left + width &&
						line.top >= top &&
						line.bottom <= top + height,
				),
				intrinsic: lines.length === 1,
			};
		},
	);
};

const readTitleBlock = () => {
	const boxes = [
		".masthead-block",
		".page-metadata",
		".checked",
		".lede",
		".next",
	].map((selector) =>
		document.querySelector(selector).getBoundingClientRect().toJSON(),
	);
	const [, , , lede, plate] = boxes;
	return {
		gaps: boxes.slice(1, -1).map((box, index) => box.top - boxes[index].bottom),
		bottomDelta: lede.bottom - plate.bottom,
		stackGap: plate.top - lede.bottom,
	};
};

const readSunWalk = () => {
	const WALK_TIMEOUT = 6_000;
	const starts = performance.now();
	const sun = document.querySelector(".sun-carrier");
	const still = [...document.querySelectorAll("html, body, body *")].filter(
		(element) => !element.closest(".sun-carrier, svg *"),
	);
	const pinned = new Map(
		still.map((element) => {
			for (let parent = element; parent; parent = parent.parentElement) {
				const { display, position } = getComputedStyle(parent);
				if (display !== "contents" && ["fixed", "sticky"].includes(position))
					return [element, parent];
			}
			return [element, null];
		}),
	);
	const boxes = () => {
		return still.map((element) => {
			const pin = pinned.get(element);
			const rect = element.getBoundingClientRect();
			if (!element.getClientRects().length) return [0, 0, 0, 0];
			const origin = pin?.getBoundingClientRect();
			return [
				rect.left - (origin?.left ?? 0),
				rect.top - (origin?.top ?? -scrollY),
				rect.width,
				rect.height,
			];
		});
	};
	const shiftedLabel = (element) => {
		const owner = element.closest("[data-label], [id]");
		return (
			element.localName +
			(element.classList.length ? `.${[...element.classList].join(".")}` : "") +
			(owner ? ` in ${owner.id || owner.dataset.label}` : "")
		);
	};

	return new Promise((resolve) => {
		let first;
		let sunStart;
		let sunTravel = 0;
		let samples = 0;
		let scrolled = false;
		const shifted = new Map();
		const sample = (now) => {
			const transition = sun
				.getAnimations()
				.find((animation) => animation.transitionProperty === "transform");
			if (transition) {
				const x = sun.getBoundingClientRect().left;
				sunStart ??= x;
				sunTravel = Math.max(sunTravel, Math.abs(x - sunStart));
				const latest = boxes();
				first ??= latest;
				latest.forEach((box, index) => {
					if (
						box.some(
							(value, coordinate) =>
								Math.abs(value - first[index][coordinate]) > 1,
						)
					) {
						const element = still[index];
						const label = shiftedLabel(element);
						if (!shifted.has(label))
							shifted.set(label, { before: first[index], after: box, scrollY });
					}
				});
				samples++;
				if (!scrolled && sunTravel > 1) {
					document.scrollingElement.scrollTo({
						top: document.querySelector(".sky-stage").offsetTop,
						behavior: "instant",
					});
					scrolled = scrollY > 0;
				}
			}
			if ((!transition && samples) || now - starts > WALK_TIMEOUT) {
				resolve({
					shifted: [...shifted.keys()],
					shifts: Object.fromEntries(shifted),
					samples,
					sunTravel,
					scrolled,
					day: document.querySelector(".dial-date").dateTime,
				});
			} else requestAnimationFrame(sample);
		};
		requestAnimationFrame(sample);
	});
};

const REGISTER_LAYOUT_CASES = {
	"sun-walk-stability": [
		"?day-moves-to=2027-06",
		readSunWalk,
		({ shifted, samples, sunTravel, scrolled, day }) => {
			assert.deepEqual(
				shifted,
				[],
				"every other box stays put while the sun travels",
			);
			assert.ok(
				samples > 2 && sunTravel > TOLERANCE && scrolled,
				"sampled the sun travelling while the page scrolled",
			);
			assert.equal(day, "2027-06-01", "the walk reaches June 2027");
		},
	],
	"search-only-finder": [
		"",
		readFinder,
		(result) => {
			assert.deepEqual(
				result,
				{ filters: [], fields: 1, afterKey: true, beforeList: true },
				"only the search stands between the period key and the list",
			);
		},
	],
	"entry-link-layout": [
		"#amazon-chime",
		readEntryLinks,
		({ links, available, gap }, width) => {
			assert.ok(
				links.length >= 2 &&
					links.every(
						(link) => link.fits && (width < WIDE_HEAD || link.inRightColumn),
					) &&
					links.some(
						(link) => Math.abs(link.width - links[0].width) > TOLERANCE,
					),
				JSON.stringify(links),
			);
			let used = 0;
			for (const [index, link] of links.entries()) {
				if (!index || used + gap + link.natural > available) {
					if (index)
						assert.ok(
							link.row > links[index - 1].row + TOLERANCE,
							JSON.stringify(links),
						);
					used = link.natural;
				} else {
					assert.ok(
						Math.abs(link.row - links[index - 1].row) <= TOLERANCE,
						JSON.stringify(links),
					);
					used += gap + link.natural;
				}
			}
		},
	],
	"equal-schedule-links": [
		SCHEDULE_STATE,
		readScheduleLinks,
		(links) => {
			assert.ok(
				links.length === SCHEDULE_COUNT &&
					links.every((link) => link.intrinsic && link.fits) &&
					links.every(
						(link) =>
							Math.abs(link.tileWidth - links[0].tileWidth) <= TOLERANCE &&
							link.width <= link.tileWidth + TOLERANCE,
					),
				"the four schedule links fit one-line labels in equal tiles, " +
					JSON.stringify(links),
			);
		},
	],
	"title-next-to-go-alignment": [
		"",
		readTitleBlock,
		({ gaps, bottomDelta, stackGap }, width) => {
			assert.ok(
				gaps.every((gap) => gap >= 0 && gap <= TITLE_GAP) &&
					(width < WIDE_HEAD
						? stackGap >= 0 && stackGap <= STACK_GAP
						: Math.abs(bottomDelta) <= TOLERANCE),
				"the title ends at the lower edge of Next to go when they stand side by side, " +
					JSON.stringify({ gaps, bottomDelta, stackGap }),
			);
		},
	],
	"search-column-width": [
		"",
		readSearchColumn,
		({ controls, field, list }) => {
			assert.ok(
				controls.length === 1 &&
					controls[0] === "find-input" &&
					field &&
					field.bottom <= list.top &&
					Math.abs(field.left - list.left) <= TOLERANCE &&
					Math.abs(field.right - list.right) <= TOLERANCE,
				"search is the sole finder control and spans the list column, " +
					JSON.stringify({ controls, field, list }),
			);
		},
	],
};

export const checkRegisterLayout = async ({ page, address, view }) => {
	const { hash, search } = new URL(address, "file:///");
	for (const [id, [state, read, check]] of Object.entries(
		REGISTER_LAYOUT_CASES,
	)) {
		if (
			hash + search !== state &&
			!(id === "entry-link-layout" && ENTRY_STATES.has(hash))
		)
			continue;
		if (id === "sun-walk-stability") await page.open(page.address);
		check(await page.read(read, hash), view.width);
	}
};
