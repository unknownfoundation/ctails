// Read the fragments a browser gives to painted inline boxes and lines of text.
export const readInlineFragments = (layout, root = document.body) => {
	const textOwners =
		'a, button, summary, label, h1, h2, h3, h4, h5, h6, caption, figcaption, li, [role="button"]';
	const transparent = new Set(["transparent", "rgba(0, 0, 0, 0)"]);
	const isGround = (style) =>
		style.backgroundImage !== "none" || !transparent.has(style.backgroundColor);
	const hasOutline = (style) =>
		style.outlineStyle !== "none" &&
		parseFloat(style.outlineWidth) > 0 &&
		!transparent.has(style.outlineColor);
	const isUnderlined = (style) =>
		style.textDecorationLine.includes("underline") &&
		!transparent.has(style.textDecorationColor);
	const inline = (style) =>
		style.display === "inline" || style.display === "inline flow";
	const hasBorder = (style) =>
		["Top", "Right", "Bottom", "Left"].some(
			(side) =>
				parseFloat(style[`border${side}Width`]) > 0 &&
				!transparent.has(style[`border${side}Color`]),
		);
	const hasFragmentPaint = (style) =>
		inline(style) && (isGround(style) || hasOutline(style) || hasBorder(style));
	const hasPaint = (style) =>
		isGround(style) ||
		hasOutline(style) ||
		hasBorder(style) ||
		style.boxShadow !== "none" ||
		isUnderlined(style);
	const bounds = ({ left, right, top, bottom }, extra = 0) => ({
		left: left - extra,
		right: right + extra,
		top: top - extra,
		bottom: bottom + extra,
	});
	const canvas = document.createElement("canvas").getContext("2d");
	const range = document.createRange();
	const paintOwners = new Map();
	const styles = new WeakMap();
	const clips = new WeakMap();
	const text = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const BASELINE_TOLERANCE = 1;
	const AUTO_UNDERLINE_EM = 1 / 16;
	const PERCENT = 100;
	const MULTISTROKE_DEPTH = 3;

	const styleOf = (element) => {
		if (!styles.has(element)) styles.set(element, getComputedStyle(element));
		return styles.get(element);
	};

	const hasEmptyClip = (element) => {
		const style = styleOf(element);
		const rect = /^rect\(([^)]+)\)$/.exec(style.clip);
		if (rect && (style.position === "absolute" || style.position === "fixed")) {
			const [top, right, bottom, left] = rect[1]
				.split(",")
				.map((value) => parseFloat(value));
			if (right <= left || bottom <= top) return true;
		}
		const inset = /^inset\(([\d.%px\s]+)(?: round [^)]+)?\)$/.exec(
			style.clipPath,
		);
		if (!inset) return false;
		const lengths = inset[1].trim().split(/\s+/);
		const [top, right = top, bottom = top, left = right] = lengths;
		const { width, height } = element.getBoundingClientRect();
		const pixels = (value, span) =>
			value.endsWith("%")
				? (parseFloat(value) * span) / PERCENT
				: parseFloat(value);
		return (
			pixels(top, height) + pixels(bottom, height) >= height ||
			pixels(left, width) + pixels(right, width) >= width
		);
	};

	const canPaintFragment = (element, fragment) => {
		if (!clips.has(element)) {
			const page = layout.root;
			const ancestors = [element, ...layout.ancestors(element)];
			if (ancestors.some(hasEmptyClip)) {
				clips.set(element, null);
				return false;
			}
			// Lines beyond the current fold can still be read by scrolling. A fixed box has only the viewport.
			const pinned = ancestors.some(
				(ancestor) => styleOf(ancestor).position === "fixed",
			);
			const visible = pinned
				? layout.viewport
				: {
						left: -page.scrollLeft,
						top: -page.scrollTop,
						right: page.scrollWidth - page.scrollLeft,
						bottom: page.scrollHeight - page.scrollTop,
					};
			let measuredBounds = visible;
			for (const clip of layout.clipAncestors(element, { includeSelf: true })) {
				measuredBounds = layout.intersect(measuredBounds, clip.bounds, {
					x: clip.clipsX,
					y: clip.clipsY,
				});
			}
			clips.set(element, measuredBounds);
		}
		const clip = clips.get(element);
		return clip !== null && layout.hasArea(layout.intersect(fragment, clip));
	};

	const isHiddenPaintOwner = (element, style) => {
		if (
			style.display === "none" ||
			style.visibility !== "visible" ||
			Number(style.opacity) === 0 ||
			hasEmptyClip(element)
		)
			return true;
		return false;
	};

	const readPaintOwnerStyle = (element) => {
		if (
			element.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
			layout.isScreenReaderOnly(element)
		)
			return null;
		const style = styleOf(element);
		if (isHiddenPaintOwner(element, style)) return null;
		return style;
	};

	const isTextPaintOwner = (element, style) =>
		element.matches(textOwners) ||
		hasFragmentPaint(style) ||
		isUnderlined(style);

	const recordPaintOwnership = ({ owned, element, style, hasOwnFlow }) => {
		// Grid and flex items are blockified. A block or item can wrap its own text within an ancestor's ground.
		if (hasOwnFlow) owned.flow ??= element;
		owned.painted ||= hasPaint(style);
		if (!owned.decoration && isUnderlined(style)) owned.decoration = style;
		if (!owned.owner && isTextPaintOwner(element, style)) {
			if (!layout.isPainted(element) || layout.isDecorative(element))
				return null;
			owned.owner = element;
		}
		return owned;
	};

	const paintOwner = (startElement) => {
		let element = startElement;
		let owned = {
			decoration: undefined,
			painted: false,
			owner: undefined,
			flow: undefined,
		};
		let style;
		do {
			style = readPaintOwnerStyle(element);
			if (!style) return null;
			const hasOwnFlow = !inline(style) && style.display !== "contents";
			owned = recordPaintOwnership({ owned, element, style, hasOwnFlow });
			if (!owned) return null;
			if (element === root || (owned.owner && hasOwnFlow)) break;
			element = element.parentElement;
		} while (element);
		const { owner, painted, flow, decoration } = owned;
		return owner && painted ? { owner, flow: flow ?? owner, decoration } : null;
	};

	const flowOfText = (node, flow) => {
		if (
			node.parentElement !== flow ||
			!/\b(?:grid|flex)\b/.test(styleOf(flow).display)
		)
			return flow;
		// Consecutive text nodes in a grid or flex container share an anonymous item until an element starts another item.
		let start = node;
		for (
			let sibling = node.previousSibling;
			sibling && sibling.nodeType !== Node.ELEMENT_NODE;
			sibling = sibling.previousSibling
		) {
			if (sibling.nodeType === Node.TEXT_NODE) start = sibling;
		}
		return start;
	};

	const appendLine = (lines, baseline, box) => {
		const line = lines.find(
			(targetLine) =>
				Math.abs(targetLine.baseline - baseline) <= BASELINE_TOLERANCE,
		);
		if (!line) {
			lines.push({ baseline, box });
			return;
		}
		line.box = {
			left: Math.min(line.box.left, box.left),
			right: Math.max(line.box.right, box.right),
			top: Math.min(line.box.top, box.top),
			bottom: Math.max(line.box.bottom, box.bottom),
		};
	};

	const inkBounds = ({ fragment, metrics, decoration }) => {
		const { left, right, bottom } = fragment;
		const baseline = bottom - metrics.fontBoundingBoxDescent;
		const top = baseline - metrics.actualBoundingBoxAscent;
		let inkBottom = baseline + metrics.actualBoundingBoxDescent;
		if (decoration) {
			const size = parseFloat(decoration.fontSize);
			const thickness =
				parseFloat(decoration.textDecorationThickness) ||
				Math.max(1, size * AUTO_UNDERLINE_EM);
			const offset = parseFloat(decoration.textUnderlineOffset);
			const underline = (() => {
				if (Number.isNaN(offset)) {
					return Math.max(1, size * AUTO_UNDERLINE_EM);
				}
				if (decoration.textUnderlineOffset.endsWith("%")) {
					return (offset * size) / PERCENT;
				}
				return offset;
			})();
			const strokes = ["double", "wavy"].includes(
				decoration.textDecorationStyle,
			)
				? MULTISTROKE_DEPTH
				: 1;
			inkBottom = Math.max(
				inkBottom,
				baseline + underline + thickness * strokes,
			);
		}
		return { baseline, box: { left, right, top, bottom: inkBottom } };
	};
	const readTextNode = (node) => {
		if (!node.data.trim()) return;
		const parent = node.parentElement;
		const owned = paintOwner(parent);
		if (!owned) return;
		const { owner, flow, decoration } = owned;
		if (!paintOwners.has(owner)) paintOwners.set(owner, new Map());
		const flows = paintOwners.get(owner);
		const textFlow = flowOfText(node, flow);
		if (!flows.has(textFlow)) flows.set(textFlow, []);
		const lines = flows.get(textFlow);
		const font = styleOf(parent);
		canvas.font = [
			font.fontStyle,
			font.fontWeight,
			font.fontSize,
			font.fontFamily,
		].join(" ");
		const metrics = canvas.measureText(node.data.trim());
		range.selectNodeContents(node);
		const fragments = [...range.getClientRects()];
		for (const fragment of fragments) {
			// An ellipsis can return both the full text range and its visible part at the same origin.
			if (
				font.textOverflow === "ellipsis" &&
				fragments.some(
					(other) =>
						other.left === fragment.left &&
						other.top === fragment.top &&
						other.right < fragment.right,
				)
			)
				continue;
			if (!canPaintFragment(parent, fragment)) continue;
			const { baseline, box } = inkBounds({ fragment, metrics, decoration });
			appendLine(lines, baseline, box);
		}
	};
	for (let node = text.nextNode(); node; node = text.nextNode())
		readTextNode(node);

	const wrapped = [];
	for (const [element, flows] of paintOwners) {
		const style = styleOf(element);
		const extent = hasOutline(style)
			? Math.max(
					0,
					parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset),
				)
			: 0;
		const fragments = hasFragmentPaint(style)
			? [...element.getClientRects()].filter((rect) =>
					canPaintFragment(element, rect),
				)
			: [];
		for (const lines of flows.values()) {
			if (lines.length < 2) continue;
			const boxes =
				fragments.length > 1
					? fragments.map((rect) => bounds(rect, extent))
					: lines.map((line) => line.box);
			wrapped.push({
				selector: layout.selector(element),
				boxes: boxes.sort((first, second) => first.top - second.top),
			});
		}
	}
	return wrapped;
};
