// Judge appearance from the settled controls, sheets and source links of one registered view: G10 to G17.
const MIN_LISTED_SOURCE_HEIGHT = 24;
const WIDE_SCHEDULE_RAIL = 1024;
const WIDE_SCHEDULE_FACE = 48;
const PHONE_SCHEDULE_FACE = 32;
const SCHEDULE_LEADING = 1.9;
const LEADING_TOLERANCE = 0.01;
const HALF = 2;
// One Chromium layout unit allows a boundary rounded by a DOM rectangle.
const LAYOUT_UNIT = 1 / 64;
// The range font box can round half a pixel away from the computed line box.
const TEXT_EDGE_TOLERANCE = 0.5;
const MAX_SHADOW_LENGTHS = 4;
const SHADOW_PART = /(?:[a-z-]+\([^)]*\)|[^\s,]+|,)/gi;
const PIXELS = /^-?(?:\d+\.?\d*|\.\d+)px$/;

const finding = (rule, selector, detail) => ({ rule, selector, detail });

const controlFindings = (controls, product, iconButtonSize) => {
	const findings = [];
	for (const { selector, borders, phase, width, height, radius } of controls) {
		if (borders.includes("dashed"))
			findings.push(finding("G10", selector, { borders, phase }));
		if (
			product !== "cloudforest" ||
			radius === undefined ||
			height === undefined ||
			radius < height / HALF
		)
			continue;
		if (
			Math.abs(width - height) <= LAYOUT_UNIT &&
			height <= iconButtonSize + LAYOUT_UNIT
		)
			continue;
		findings.push(
			finding("G11", selector, { width, height, radius, iconButtonSize }),
		);
	}
	return findings;
};

// The foot list is a card's index of pages and repeats the links that end its sections by design, so the list's rows
// (marked by the page as listed) are judged among themselves and never against a section's link.
const repeatedSources = (allSources) => {
	const sources = allSources.filter((source) => !source.listed);
	// A section is the innermost block or heading of a link's scope; the head of a card is a section of its own, so a
	// link never reaches up to an ancestor.
	const sectionOf = (source) => JSON.stringify(source.scope.at(-1));
	const destinations = new Map();
	const repeated = sources.flatMap((source) => {
		const key = JSON.stringify([sectionOf(source), source.href]);
		const prior = destinations.get(key);
		if (!prior) destinations.set(key, source);
		return prior
			? [
					finding("G12", source.selector, {
						href: source.href,
						offeredAt: prior.selector,
					}),
				]
			: [];
	});
	const named = new Map();
	const renamed = sources.flatMap((source) => {
		const key = JSON.stringify([sectionOf(source), source.name]);
		const prior = named.get(key);
		if (!prior) named.set(key, source);
		return prior && prior.href !== source.href
			? [
					finding("G12", source.selector, {
						name: source.name,
						href: source.href,
						otherHref: prior.href,
						offeredAt: prior.selector,
					}),
				]
			: [];
	});
	const rows = new Map();
	const listedTwice = allSources
		.filter((source) => source.listed)
		.flatMap((source) => {
			const prior = rows.get(source.href);
			if (!prior) rows.set(source.href, source);
			return prior
				? [
						finding("G12", source.selector, {
							href: source.href,
							offeredAt: prior.selector,
						}),
					]
				: [];
		});
	return [...repeated, ...renamed, ...listedTwice];
};

const fillsViewport = (box, { width, height }) => {
	return (
		box.top <= LAYOUT_UNIT &&
		box.left <= LAYOUT_UNIT &&
		box.right >= width - LAYOUT_UNIT &&
		box.bottom >= height - LAYOUT_UNIT
	);
};

const hasFlatShadow = (shadow, color) => {
	if (!color) return false;
	const parts = shadow.match(SHADOW_PART) ?? [];
	const lengths = parts.filter((part) => PIXELS.test(part));
	const paint = parts.filter((part) => !PIXELS.test(part));
	if (
		paint.length !== 1 ||
		paint[0] !== color ||
		lengths.length < 2 ||
		lengths.length > MAX_SHADOW_LENGTHS
	)
		return false;
	const [x, y, blur = 0] = lengths.map(Number.parseFloat);
	return (x !== 0 || y !== 0) && blur === 0;
};

const inside = (box, bounds) => {
	return (
		box.left >= bounds.left - LAYOUT_UNIT &&
		box.right <= bounds.right + LAYOUT_UNIT &&
		box.top >= bounds.top - LAYOUT_UNIT &&
		box.bottom <= bounds.bottom + LAYOUT_UNIT
	);
};

const sheetFindings = (sheets, viewport) => {
	const findings = [];
	for (const sheet of sheets) {
		const {
			selector,
			box,
			paddingBox,
			shadow,
			shadowColor,
			actions,
			optionBackgrounds,
			actionRows,
			actionRowIsLast,
			quietAtStart,
			mainAtEnd,
			footerGap,
			spaceBeforeActions,
		} = sheet;
		if (!(fillsViewport(box, viewport) || hasFlatShadow(shadow, shadowColor))) {
			findings.push(
				finding("G13", selector, { shadow, expectedColor: shadowColor }),
			);
		}
		const headerActions = sheet.headerActions ?? [];
		if (headerActions.length)
			findings.push(
				finding("G14", selector, {
					headerActions: headerActions.map((action) => action.selector),
				}),
			);
		if (!actions.length) continue;
		if (optionBackgrounds.length) {
			const actionsOutside = actions
				.filter((action) => !inside(action.box, paddingBox))
				.map((action) => action.selector);
			const mainWithOptionBackground = actions
				.filter(
					(action) =>
						!action.quiet && optionBackgrounds.includes(action.background),
				)
				.map((action) => action.selector);
			if (
				actionRows !== 1 ||
				!actionRowIsLast ||
				!quietAtStart ||
				!mainAtEnd ||
				actionsOutside.length ||
				mainWithOptionBackground.length
			) {
				findings.push(
					finding("G14", selector, {
						actionRows,
						actionRowIsLast,
						quietAtStart,
						mainAtEnd,
						actionsOutside,
						mainWithOptionBackground,
					}),
				);
			}
		}
		if (spaceBeforeActions > footerGap + TEXT_EDGE_TOLERANCE) {
			findings.push(
				finding("G15", selector, { spaceBeforeActions, footerGap }),
			);
		}
	}
	return findings;
};

const onSameLine = (word, mark) => {
	// Different fonts and an inline icon have different heights even when their line is the same.
	const centre = (mark.top + mark.bottom) / HALF;
	return centre > word.top && centre < word.bottom;
};

const sourceFindings = ({
	sources,
	choiceBackgrounds,
	buttonHeight,
	viewport,
}) => {
	const findings = repeatedSources(sources);
	const scheduleMinimum =
		viewport.width >= WIDE_SCHEDULE_RAIL
			? WIDE_SCHEDULE_FACE
			: PHONE_SCHEDULE_FACE;
	const scheduleHeights = new Map();
	// The schedule rail shares the height of its longest label across all faces.
	for (const { scheduleRail, lines, fontSize } of sources) {
		if (scheduleRail) {
			const labelHeight = lines * fontSize * SCHEDULE_LEADING;
			scheduleHeights.set(
				scheduleRail,
				Math.max(
					scheduleHeights.get(scheduleRail) ?? scheduleMinimum,
					labelHeight,
				),
			);
		}
	}
	for (const {
		selector,
		height,
		background,
		headingLines,
		markLines,
		listed,
		lines = 1,
		beneathPlate,
		scheduleRail,
		lineHeight,
		fontSize,
		fullTarget,
	} of sources) {
		const matchesChoice = choiceBackgrounds.includes(background);
		const scheduleHeight = scheduleHeights.get(scheduleRail);
		// A card's foot list is running body text, so its links use the 24 px target.
		const wrongHeight = (() => {
			if (scheduleHeight === undefined) {
				if (fullTarget) {
					return (
						height + TEXT_EDGE_TOLERANCE < buttonHeight ||
						(lines === 1 && height - TEXT_EDGE_TOLERANCE > buttonHeight)
					);
				}
				if (listed) {
					return height < MIN_LISTED_SOURCE_HEIGHT;
				}
				return height >= buttonHeight * Math.max(1, lines);
			}
			return (
				!Number.isFinite(scheduleHeight) ||
				Math.abs(height - scheduleHeight) > TEXT_EDGE_TOLERANCE
			);
		})();
		const leading = lineHeight / fontSize;
		const wrongLeading =
			scheduleRail &&
			(!Number.isFinite(leading) ||
				Math.abs(leading - SCHEDULE_LEADING) > LEADING_TOLERANCE);
		if (wrongHeight || wrongLeading || matchesChoice) {
			findings.push(
				finding("G16", selector, {
					height,
					...(scheduleHeight === undefined
						? { buttonHeight }
						: { scheduleHeight }),
					...(wrongLeading && { leading, expectedLeading: SCHEDULE_LEADING }),
					...(matchesChoice && { choiceBackground: background }),
				}),
			);
		}
		if (
			!beneathPlate &&
			headingLines?.length &&
			markLines?.length &&
			!markLines.every((mark) => onSameLine(headingLines.at(-1), mark))
		) {
			findings.push(
				finding("G17", selector, {
					word: headingLines.at(-1),
					mark: markLines,
				}),
			);
		}
	}
	return findings;
};

export const findAppearanceFindings = (
	{ appearance, viewport },
	{ product },
) => {
	if (!appearance) return [];
	const {
		controls,
		sheets,
		sources,
		choiceBackgrounds,
		buttonHeight,
		iconButtonSize,
	} = appearance;
	return [
		...controlFindings(controls, product, iconButtonSize),
		...sheetFindings(sheets, viewport),
		...sourceFindings({ sources, choiceBackgrounds, buttonHeight, viewport }),
	];
};
