// Judge the rendered-state observations without a browser, one verdict per rule and element.
import { listProductsInBarOrder } from "../../../../../src/shared/build/places.mjs";
import { buildSourceAddressLabel as sourceAddressLabel } from "../../../../../src/shared/sources/build-source-address-label.mjs";
import { findAppearanceFindings } from "./appearance.mjs";
import { findSpacingFindings } from "./spacing.mjs";

// A CSS pixel absorbs the rounding difference between client dimensions and fractional DOM rectangles.
const PIXEL = 1;
const RAW_ADDRESS =
	/^(?:(?:[a-z][a-z\d+.-]*:|\/\/|www\.)\S+|(?:[\w-]+\.)+[a-z]{2,}(?:[/?#]\S*)?)$/i;
const RELATIVE_ADDRESS = /^(?:[.#/]|\S+\.html(?:[?#]|$))/i;
const SAFE_REL = new Set(["noopener", "noreferrer"]);
const WORD_OR_NUMBER = /[\p{L}\p{N}]/u;
// A name made of several words (snake_case, kebab-case or camelCase) cannot be mistaken for a word of the language.
const COMPOUND_NAME = /[_-]|[a-z][A-Z]/;
const PERCENT = "%";
// CSS writes a whole dimension as 100%; an inset in percent is a share of it.
const FULL_PERCENT = 100;
const INSET_CALL = /^inset\(([^)]*)\)$/;
const CLIP_RECTANGLE = /^rect\(([^)]*)\)$/;

const normalize = (text) => text.replace(/\s+/g, " ").trim();
const finding = (rule, selector, detail) => ({ rule, selector, detail });

const measureCut = (box, bounds) => {
	return {
		x: Math.max(0, bounds.left - box.left, box.right - bounds.right),
		y: Math.max(0, bounds.top - box.top, box.bottom - bounds.bottom),
	};
};

const fits = ({ box, bounds }) => {
	const cut = measureCut(box, bounds);
	return (
		box.right > box.left &&
		box.bottom > box.top &&
		cut.x <= PIXEL &&
		cut.y <= PIXEL
	);
};

const isOutside = (box, { width, height }) => {
	return (
		box.right <= 0 || box.left >= width || box.bottom <= 0 || box.top >= height
	);
};

// A point beyond the view cannot be pressed for a control larger than the view on that axis, wherever it is scrolled.
const isBeyondOversizeControl = ({ x, y }, box, { width, height }) => {
	const beyondX = x < 0 || x >= width;
	const beyondY = y < 0 || y >= height;
	return (
		(beyondX || beyondY) &&
		(!beyondX || box.right - box.left > width) &&
		(!beyondY || box.bottom - box.top > height)
	);
};

const insetLengths = (insetValues, { width, height }) => {
	const [edges] = insetValues.split(/\bround\b/);
	const [top, right = top, bottom = top, left = right] = edges
		.trim()
		.split(/\s+/);
	const length = (value, whole) =>
		value.endsWith(PERCENT)
			? (Number.parseFloat(value) * whole) / FULL_PERCENT
			: Number.parseFloat(value);
	return {
		vertical: length(top, height) + length(bottom, height),
		horizontal: length(left, width) + length(right, width),
	};
};

// A clip that leaves no area paints nothing, so the control is kept for assistive technology and cannot be seen or pressed.
const isClippedAway = ({ clipPath = "none", clip = "auto" } = {}, box) => {
	const size = { width: box.right - box.left, height: box.bottom - box.top };
	const inset = INSET_CALL.exec(clipPath);
	if (inset) {
		const { vertical, horizontal } = insetLengths(inset[1], size);
		return vertical >= size.height || horizontal >= size.width;
	}
	const rectangle = CLIP_RECTANGLE.exec(clip);
	if (!rectangle) return false;
	const [top, right, bottom, left] = rectangle[1]
		.split(",")
		.map(Number.parseFloat);
	return right <= left || bottom <= top;
};

const findMissedPoints = ({ box, points }, viewport) => {
	return points.filter(
		(point) =>
			!point.reaches &&
			!point.stands &&
			!point.outside &&
			!point.sibling &&
			!isBeyondOversizeControl(point, box, viewport),
	);
};

// A bar pinned over the page covers what the position the page leaves a control at puts under it, and a visitor scrolls
// on. A control the bar covers where the page landed it or where the gate centred it is no finding when the scroll that
// puts it below the bar, with the bar's height as margin (the `cleared` measure), leaves it uncovered and reachable in
// the strip the bar leaves free; a control the bar covers at every position, one the strip cannot hold, or one covered
// there by another element as well, is still found. A `cleared` press is its own judge: it finds itself.
const isUncoveredByScroll = ({ selector }, missed, presses, viewport) => {
	if (!missed.every(({ cover }) => cover)) return false;
	const cleared = presses.find(
		(press) => press.phase === "cleared" && press.selector === selector,
	);
	return Boolean(cleared) && findMissedPoints(cleared, viewport).length === 0;
};

const findPressFindings = ({ presses, viewport }) => {
	return presses.flatMap((press) => {
		const { selector, phase, box, clipping } = press;
		if (isOutside(box, viewport) || isClippedAway(clipping, box)) return [];
		const missed = findMissedPoints(press, viewport);
		if (!missed.length || isUncoveredByScroll(press, missed, presses, viewport))
			return [];
		return [finding("G1", selector, { phase, box, missed })];
	});
};

const findWindowFindings = ({ windows }) => {
	return windows
		.filter(({ flowing }) => !flowing)
		.flatMap(({ selector, targets }) => {
			if (!targets.some((target) => target.kind === "heading")) {
				return [
					finding("G2", selector, { headings: 0 }),
					...findWindowTargetFindings(selector, targets),
				];
			}
			return findWindowTargetFindings(selector, targets);
		});
};

const findWindowTargetFindings = (window, targets) => {
	return targets.flatMap(({ selector, kind, initial, scrolled }) => {
		if (
			fits(initial) ||
			(kind !== "pinned action" && scrolled && fits(scrolled))
		)
			return [];
		return [finding("G2", selector, { window, kind, initial, scrolled })];
	});
};

const findSidewaysFindings = ({
	viewport: { width, scrollWidth },
	elements,
	scrollWidths = [],
	moved = [],
}) => {
	const widest = Math.max(scrollWidth, ...scrollWidths);
	const findings =
		widest - width > PIXEL
			? [finding("G3", "html", { width, scrollWidth: widest })]
			: [];
	for (const { selector, box, decorative, inert, clipX } of [
		...elements,
		...moved,
	]) {
		const shown =
			box && clipX
				? {
						...box,
						left: Math.max(box.left, clipX.left),
						right: Math.min(box.right, clipX.right),
					}
				: box;
		if (decorative || !shown || shown.right <= shown.left) continue;
		// A closed panel is marked inert by the page and lies beside the view, where nothing of it shows or can be reached.
		if (inert && (shown.right <= 0 || shown.left >= width)) continue;
		if (shown.left < -PIXEL || shown.right - width > PIXEL)
			findings.push(finding("G3", selector, { width, box }));
	}
	return findings;
};

const findFocusFindings = ({ focus }) => {
	return focus.flatMap(({ selector, box, points }) => {
		const covered = points.filter((point) => point.cover);
		return covered.length ? [finding("G4", selector, { box, covered })] : [];
	});
};

const findTextClipFindings = ({ textClips }) => {
	return textClips.flatMap(
		({ selector, clipper, text, box, bounds, truncation, hidden }) => {
			// Text with no visible part is kept for a screen reader on purpose; a cut word shows part of itself.
			if (hidden) return [];
			const cut = measureCut(box, bounds);
			if (cut.x <= PIXEL && cut.y <= PIXEL) return [];
			if (truncation?.caption && normalize(truncation.fullText)) return [];
			if (
				(cut.y <= PIXEL || truncation?.fitsVertically) &&
				truncation?.singleLine &&
				normalize(truncation.fullText) &&
				normalize(truncation.name) === normalize(truncation.fullText)
			)
				return [];
			return [finding("G5", selector, { text, clipper, box, bounds, cut })];
		},
	);
};

// A box that flows with the page and scrolls by itself holds content a visitor may never find: the page's own scroll is
// the one every visitor knows. A window keeps its own scroll, which G2 judges, and so does a panel pinned to the view
// (a side column, a drawer); a sideways scroller is G3's. So a control or a line of text that such a box cuts along
// its vertical axis is a finding, however the box is scrolled.
const findScrollBoxFindings = ({ scrollCuts = [] }) => {
	return scrollCuts
		.filter(({ inWindow, pinned }) => !inWindow && !pinned)
		.flatMap(({ selector, kind, clipper, text, box, bounds }) => {
			const { y } = measureCut(box, bounds);
			return y > PIXEL
				? [
						finding("G9", selector, {
							kind,
							clipper,
							text: text ?? "",
							box,
							bounds,
							cut: y,
						}),
					]
				: [];
		});
};

const isOutbound = (href, productUrl) => {
	const destination = URL.canParse(href) ? new URL(href) : null;
	const root = new URL(productUrl);
	return (
		!destination ||
		destination.protocol !== root.protocol ||
		destination.host !== root.host ||
		!destination.pathname.startsWith(root.pathname)
	);
};

const isSiteBarDestination = (href, productUrl) => {
	return listProductsInBarOrder().some(
		(product) =>
			href === new URL("../" + product + "/index.html", productUrl).href,
	);
};

const hasSafeRel = (rel) => {
	const tokens = rel.toLowerCase().split(/\s+/);
	return (
		!tokens.includes("opener") && tokens.some((token) => SAFE_REL.has(token))
	);
};

// A bare word that is also a key is an ordinary word unless it is the whole text of an element; a compound name never is.
const findShownKey = ({ text = "", ownText }, fieldNames) => {
	if (fieldNames.has(text)) return text;
	return fieldNames.has(ownText) && COMPOUND_NAME.test(ownText)
		? ownText
		: undefined;
};

const findForbiddenFindings = ({ elements }, { productUrl, fieldNames }) => {
	const findings = [];
	for (const element of elements) {
		const {
			selector,
			quotation,
			text = "",
			link,
			dataRegion,
			textOwner,
			labelled,
		} = element;
		if (quotation) findings.push(finding("G6", selector, { quotation, text }));
		if (dataRegion && textOwner !== false && !labelled) {
			const key = findShownKey(element, fieldNames);
			if (key !== undefined)
				findings.push(finding("G6", selector, { fieldKey: key }));
		}
		if (!link) continue;
		const {
			href,
			rawHref,
			target,
			rel,
			siteBar,
			sourceAddresses,
			addressLabel,
			fullAddress,
		} = link;
		const shortened =
			sourceAddresses && sourceAddressLabel(href, sourceAddresses);
		const listedLabel = shortened && fullAddress ? href : shortened;
		const wrongAddress = sourceAddresses
			? (addressLabel ?? text) !== listedLabel
			: RAW_ADDRESS.test(text) ||
				(text === rawHref && RELATIVE_ADDRESS.test(text));
		if (wrongAddress) {
			findings.push(finding("G6", selector, { rawAddress: text, href }));
		}
		const sameTab = siteBar && isSiteBarDestination(href, productUrl);
		const targetName = target.toLowerCase();
		const wrongTarget = sameTab
			? !["", "_self"].includes(targetName)
			: isOutbound(href, productUrl) &&
				(targetName !== "_blank" || !hasSafeRel(rel));
		if (wrongTarget)
			findings.push(finding("G6", selector, { outbound: href, target, rel }));
	}
	return findings;
};

const countListValues = (values) => {
	const counts = new Map();
	for (const value of values) {
		if (typeof value !== "string" && typeof value !== "number") continue;
		const text = normalize(String(value));
		counts.set(text, (counts.get(text) ?? 0) + 1);
	}
	return counts;
};

const findRepeatedTextFindings = ({ elements }, { listValues }) => {
	const lines = new Map(elements.map((element) => [element.selector, element]));
	const siblings = new Map();
	const findings = [];
	for (const {
		selector,
		parent,
		text,
		listRef,
		recordId,
		seatRecord,
		visualRecord,
		cell,
		namedLink,
	} of elements) {
		if (!parent || !text || !WORD_OR_NUMBER.test(text)) continue;
		const parentLine = lines.get(parent);
		// A wrapper and its child can describe one text run. The parent's own text is a separate run.
		if (parentLine?.ownText === text)
			findings.push(finding("G7", selector, { text, repeatedBy: parent }));
		// A cell is read under its own heading, so equal values in one row are different facts.
		if (cell) continue;
		if (!siblings.has(parent)) {
			const values = listValues.get(listRef) ?? [];
			siblings.set(parent, {
				seen: new Map(),
				source: countListValues(values),
				recordIds: new Set(
					values.flatMap((value) => (value?.id ? [value.id] : [])),
				),
				seenRecords: new Set(),
			});
		}
		const { seen, source, recordIds, seenRecords } = siblings.get(parent);
		const earlier = seen.get(text);
		const separateDestination =
			namedLink &&
			earlier?.links.every(
				(link) =>
					link && link.href !== namedLink.href && link.name !== namedLink.name,
			);
		// A projection can collapse distinct records to the same visible label. Each row must still name its own record.
		const record = seatRecord
			? "seat:" + seatRecord
			: visualRecord
				? "picture:" + visualRecord
				: recordIds.has(recordId)
					? "list:" + recordId
					: null;
		const projected = Boolean(record) && !seenRecords.has(record);
		if (projected) seenRecords.add(record);
		if (
			earlier &&
			!separateDestination &&
			earlier.count >= (source.get(text) ?? 0) &&
			!(projected && earlier.projected)
		) {
			findings.push(
				finding("G7", selector, {
					text,
					repeatedBy: earlier.selector,
					region: parent,
				}),
			);
		}
		seen.set(text, {
			selector: earlier?.selector ?? selector,
			count: (earlier?.count ?? 0) + 1,
			projected: projected && (earlier?.projected ?? true),
			links: [...(earlier?.links ?? []), namedLink],
		});
	}
	return findings;
};

const findWrappedPaintFindings = ({ wrappedPaint = [] }) => {
	return wrappedPaint.flatMap(({ selector, boxes }) => {
		const findings = [];
		for (const [index, first] of boxes.entries()) {
			for (const second of boxes.slice(index + 1)) {
				if (
					first.left < second.right &&
					second.left < first.right &&
					first.top <= second.bottom &&
					second.top <= first.bottom
				) {
					findings.push({ rule: "G18", selector, detail: { first, second } });
				}
			}
		}
		return findings;
	});
};

const findSnapshotFindings = (snapshot, context) => {
	return [
		...findWindowFindings(snapshot),
		...findSidewaysFindings(snapshot),
		...findTextClipFindings(snapshot),
		...findScrollBoxFindings(snapshot),
		...findForbiddenFindings(snapshot, context),
		...findRepeatedTextFindings(snapshot, context),
		...findSpacingFindings(snapshot, PIXEL),
		...findAppearanceFindings(snapshot, context),
		...findWrappedPaintFindings(snapshot),
	];
};

export const findVisibilityFindings = (observations, context) => {
	const findings = [
		...findPressFindings(observations),
		...findFocusFindings(observations),
		...findSnapshotFindings(observations, context),
		...(observations.scrollObservations ?? []).flatMap((snapshot) =>
			findSnapshotFindings(snapshot, context),
		),
	];
	// The same blockage can appear at the registered position and after scrolling. Keep the first measured example.
	const reported = new Set();
	return findings.filter(({ rule, selector, detail }) => {
		const key = JSON.stringify([
			rule,
			selector,
			Object.keys(detail).join(","),
			detail.clipper,
			detail.gaps?.map((gap) => gap.from),
			detail.heights?.map((control) => control.selector),
		]);
		if (reported.has(key)) return false;
		reported.add(key);
		return true;
	});
};

export const formatVisibilityFinding = (
	{ product, address, width, height },
	{ rule, selector, detail },
) => {
	return `${product} ${address} ${width}x${height} ${rule} ${selector} ${JSON.stringify(detail)}`;
};
