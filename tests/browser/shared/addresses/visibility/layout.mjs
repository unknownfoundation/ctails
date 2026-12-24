// Read layout coordinates for the gate without deciding whether a box passes.
export const createLayoutReader = ({ width, height }) => {
	const viewport = { left: 0, top: 0, right: width, bottom: height };
	// Screen-reader-only text occupies a one-pixel box so that it still appears in the accessibility tree.
	const HIDDEN_BOX = 1;
	const clippedOverflow = new Set(["hidden", "clip"]);
	const scrollOverflow = new Set(["auto", "scroll", "overlay"]);
	const drawnMedia = "svg, img, canvas, video, picture";
	const decorator =
		'[data-decorative], [aria-hidden="true"], [role="presentation"], [role="none"]';
	const operable =
		"a[href], button, input, select, textarea, summary, [tabindex]";
	const windows = 'dialog[open], [role="dialog"], [role="alertdialog"]';
	let selectors = new WeakMap();
	const styles = new WeakMap();
	const root = document.scrollingElement;

	const box = ({ left, top, right, bottom }) => ({ left, top, right, bottom });
	const rectangle = (element) => box(element.getBoundingClientRect());
	const hasArea = (rect) => rect.right > rect.left && rect.bottom > rect.top;
	const scrollWidth = () =>
		Math.max(root.scrollWidth, document.documentElement.scrollWidth);
	const scrollable = (element, axis) =>
		axis === "x"
			? element.scrollWidth > element.clientWidth
			: element.scrollHeight > element.clientHeight;

	const selector = (element) => {
		if (!selectors.has(element)) {
			const tag = CSS.escape(element.localName);
			let path = tag;
			if (element.id && document.getElementById(element.id) === element)
				path = "#" + CSS.escape(element.id);
			else if (element.parentElement) {
				let position = 1;
				for (
					let previous = element.previousElementSibling;
					previous;
					previous = previous.previousElementSibling
				) {
					if (previous.localName === element.localName) position++;
				}
				path =
					selector(element.parentElement) +
					" > " +
					tag +
					":nth-of-type(" +
					position +
					")";
			}
			selectors.set(element, path);
		}
		return selectors.get(element);
	};

	const clearSelectors = () => {
		selectors = new WeakMap();
	};

	const style = (element) => {
		if (!styles.has(element)) styles.set(element, getComputedStyle(element));
		return styles.get(element);
	};

	const isScreenReaderOnly = (element) => {
		const computed = style(element);
		return (
			element.clientWidth <= HIDDEN_BOX &&
			element.clientHeight <= HIDDEN_BOX &&
			(computed.clip !== "auto" || computed.clipPath !== "none")
		);
	};

	const isPainted = (element) => {
		return (
			element.checkVisibility({
				opacityProperty: true,
				visibilityProperty: true,
			}) && !isScreenReaderOnly(element)
		);
	};

	const isDecorative = (element) => {
		// A box marked as decoration that holds nothing to read or press is scenery; one holding text stays judged.
		return Boolean(
			element.closest("[data-decorative]") ||
				element.closest(drawnMedia)?.closest(decorator) ||
				(element.closest(decorator) &&
					!element.textContent.trim() &&
					!element.querySelector(operable)),
		);
	};

	const clientBox = (element) => {
		const {
			left,
			top,
			width: frameWidth,
			height: frameHeight,
		} = element.getBoundingClientRect();
		// Client sizes exclude the border and scrollbars. The same scale keeps transformed client edges in viewport space.
		const scaleX = element.offsetWidth ? frameWidth / element.offsetWidth : 1;
		const scaleY = element.offsetHeight
			? frameHeight / element.offsetHeight
			: 1;
		const startX = left + element.clientLeft * scaleX;
		const startY = top + element.clientTop * scaleY;
		return {
			left: startX,
			top: startY,
			right: startX + element.clientWidth * scaleX,
			bottom: startY + element.clientHeight * scaleY,
		};
	};

	function* ancestors(element) {
		for (
			let current = element.parentElement;
			current && current !== root;
			current = current.parentElement
		) {
			yield current;
		}
	}

	const establishesFixedBlock = (computed) => {
		return (
			computed.transform !== "none" ||
			computed.perspective !== "none" ||
			computed.filter !== "none" ||
			/(?:layout|paint|strict|content)/.test(computed.contain)
		);
	};

	function* clipAncestors(element, { includeSelf = false } = {}) {
		let fixed = false;
		for (let current = element; current; current = current.parentElement) {
			if (current === root) break;
			const computed = style(current);
			if (fixed && !establishesFixedBlock(computed)) continue;
			fixed = computed.position === "fixed";
			if (current === element && !includeSelf) continue;
			const clipsX = clippedOverflow.has(computed.overflowX);
			const clipsY = clippedOverflow.has(computed.overflowY);
			const scrollsX =
				scrollOverflow.has(computed.overflowX) && scrollable(current, "x");
			const scrollsY =
				scrollOverflow.has(computed.overflowY) && scrollable(current, "y");
			if (clipsX || clipsY || scrollsX || scrollsY) {
				yield {
					element: current,
					bounds: clientBox(current),
					clipsX,
					clipsY,
					scrollsX,
					scrollsY,
				};
			}
		}
	}

	// A box pinned to the view, or lying in one, keeps its own scroll by design, as a window does.
	const isPinned = (element) => {
		for (
			let current = element;
			current && current !== document.body;
			current = current.parentElement
		) {
			if (["fixed", "sticky"].includes(style(current).position)) return true;
		}
		return false;
	};

	// The body is the page's own scroller where a page gives it the scroll, so it is no box inside the page.
	const isBoxInPage = (scroller) => scroller !== document.body;

	// The boxes inside the page that scroll up and down by themselves around an element, each with its client box, whether
	// it lies in a window (whose own scroll G2 judges) and whether it is pinned to the view.
	function* verticalScrollBoxes(element, options) {
		for (const { element: scroller, bounds, scrollsY } of clipAncestors(
			element,
			options,
		)) {
			if (scrollsY && isBoxInPage(scroller))
				yield {
					selector: selector(scroller),
					bounds,
					inWindow: Boolean(scroller.closest(windows)),
					pinned: isPinned(scroller),
				};
		}
	}

	const intersect = (subject, bounds, { x = true, y = true } = {}) => {
		return {
			left: x ? Math.max(subject.left, bounds.left) : subject.left,
			right: x ? Math.min(subject.right, bounds.right) : subject.right,
			top: y ? Math.max(subject.top, bounds.top) : subject.top,
			bottom: y ? Math.min(subject.bottom, bounds.bottom) : subject.bottom,
		};
	};

	const visibleWidthBox = (element) => {
		let bounds = rectangle(element);
		for (const clip of clipAncestors(element)) {
			// A genuine horizontal scroller exposes only its visible slice. A cut-off row has no such way to read it.
			if (clip.scrollsX) bounds = intersect(bounds, clip.bounds, { y: false });
		}
		return hasArea(bounds) ? bounds : null;
	};

	// The visitor can scroll the page and boxes that offer scrollbars, never a box that merely clips.
	const isUserScrollable = (current) =>
		current === root ||
		scrollOverflow.has(style(current).overflowX) ||
		scrollOverflow.has(style(current).overflowY);

	const scrollPositions = (element) => {
		return [...ancestors(element), root]
			.filter(
				(current) =>
					current === root ||
					current.scrollTop ||
					current.scrollLeft ||
					scrollable(current, "x") ||
					scrollable(current, "y"),
			)
			.map((current) => ({
				element: current,
				left: current.scrollLeft,
				top: current.scrollTop,
				isUserScrollable: isUserScrollable(current),
			}));
	};

	// Focus and scrolling into view also move a clipping box, which the visitor could never move.
	const restoreUnscrollable = (positions) => {
		restoreScroll(positions.filter((position) => !position.isUserScrollable));
	};

	// The horizontal span every non-scrolling clipping ancestor leaves open, or none where nothing clips sideways.
	const clipSpanX = (element) => {
		let span = null;
		for (const { bounds, clipsX } of clipAncestors(element)) {
			if (!clipsX) continue;
			span = span
				? {
						left: Math.max(span.left, bounds.left),
						right: Math.min(span.right, bounds.right),
					}
				: { left: bounds.left, right: bounds.right };
		}
		return span;
	};

	const restoreScroll = (positions) => {
		for (const { element, left, top } of positions) {
			if (element.scrollLeft !== left || element.scrollTop !== top)
				element.scrollTo({ left, top, behavior: "instant" });
		}
	};

	return {
		viewport,
		root,
		windows,
		box,
		rectangle,
		hasArea,
		scrollWidth,
		selector,
		clearSelectors,
		style,
		isPainted,
		isDecorative,
		isScreenReaderOnly,
		clientBox,
		ancestors,
		clipAncestors,
		isPinned,
		isBoxInPage,
		verticalScrollBoxes,
		intersect,
		visibleWidthBox,
		clipSpanX,
		scrollPositions,
		restoreScroll,
		restoreUnscrollable,
	};
};
