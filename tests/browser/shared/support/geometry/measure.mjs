// What the browser measures of a page for the geometry test: the width of the document and, for every element marked
// data-field, its own box against its content, how far an ancestor that hides its overflow cuts it, and the same for each
// descendant that hides its overflow (a child that clips the text keeps the overflow out of its parent's size).
// `measurePage` is the function the browser runs (its text is evaluated there, so it holds nothing of this file);
// judge.mjs says what the numbers mean.
//
// An element is not seen only where it is not shown on purpose: it has no box (display none, a part not shown), it is
// hidden by `visibility`, it or an ancestor says so (`aria-hidden="true"`, `inert`), or it is a pixel wide and a pixel
// tall at once (a text kept for a screen reader alone, clipped on purpose), or it is inside such a clipped screen-reader
// box. A Forest area's caption may truncate with an ellipsis on its own inline axis. A text pushed wholly out of a clipping box,
// or collapsed to no height, is shown on no screen: it is seen, and cut. An element whose display is inline has no box of
// its own to measure (null). A box that scrolls on an axis shows its content by scrolling. What it cannot see: text a
// script writes after the measure, and an element inside a closed shadow root.

export const measurePage = () => {
	const HIDES = new Set(["hidden", "clip"]);
	const SCROLLS = new Set(["auto", "scroll"]);
	const NEGLIGIBLE = 1;
	const MAX_CLASSES = 2;
	const MAX_TEXT = 24;
	const MARK = "[data-field]";
	const where = (element) => {
		const classes = [...element.classList]
			.slice(0, MAX_CLASSES)
			.map((name) => `.${name}`)
			.join("");
		const text = (element.textContent || "")
			.replace(/\s+/g, " ")
			.trim()
			.slice(0, MAX_TEXT);
		return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${classes} "${text}"`;
	};
	// how much of an element the clip of its ancestors hides. A box that scrolls on an axis shows what lies past its edge
	// by scrolling: from it upwards, only the part of the element inside the scrolling box can be hidden on that axis
	const ancestorClip = (ancestor, own) => {
		const style = getComputedStyle(ancestor);
		const clipsX = HIDES.has(style.overflowX);
		const clipsY = HIDES.has(style.overflowY);
		const frame = ancestor.getBoundingClientRect();
		const left = frame.left + ancestor.clientLeft;
		const top = frame.top + ancestor.clientTop;
		const right = left + ancestor.clientWidth;
		const bottom = top + ancestor.clientHeight;
		const within = (value, low, high) => Math.min(Math.max(value, low), high);
		if (SCROLLS.has(style.overflowX)) {
			own.left = within(own.left, left, right);
			own.right = within(own.right, left, right);
		}
		if (SCROLLS.has(style.overflowY)) {
			own.top = within(own.top, top, bottom);
			own.bottom = within(own.bottom, top, bottom);
		}
		if (!(clipsX || clipsY)) return null;
		const hiddenX = clipsX
			? Math.max(0, left - own.left) + Math.max(0, own.right - right)
			: 0;
		const hiddenY = clipsY
			? Math.max(0, top - own.top) + Math.max(0, own.bottom - bottom)
			: 0;
		return { hiddenX, hiddenY };
	};

	const clippedBy = (element) => {
		const rect = element.getBoundingClientRect();
		const own = {
			left: rect.left,
			right: rect.right,
			top: rect.top,
			bottom: rect.bottom,
		};
		let worst = null;
		for (
			let ancestor = element.parentElement;
			ancestor && ancestor !== document.documentElement;
			ancestor = ancestor.parentElement
		) {
			const cut = ancestorClip(ancestor, own);
			if (!cut) continue;
			const { hiddenX, hiddenY } = cut;
			if (hiddenX + hiddenY > (worst ? worst.hiddenX + worst.hiddenY : 0))
				worst = {
					by: where(ancestor),
					hiddenX: Math.round(hiddenX),
					hiddenY: Math.round(hiddenY),
				};
		}
		return worst;
	};
	const isHiddenOnPurpose = (element) => {
		if (element.closest('[aria-hidden="true"], [inert]')) return true;
		for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
			const style = getComputedStyle(ancestor);
			if (
				ancestor.clientWidth <= NEGLIGIBLE &&
				ancestor.clientHeight <= NEGLIGIBLE &&
				style.position === "absolute" &&
				style.clipPath === "inset(50%)" &&
				HIDES.has(style.overflowX) &&
				HIDES.has(style.overflowY)
			)
				return true;
		}
		return false;
	};
	const measure = (element, from, place) => {
		const style = getComputedStyle(element);
		const hasBox = element.getClientRects().length > 0;
		const isInline = style.display === "inline";
		const rect = element.getBoundingClientRect();
		const isOnePixel = rect.width <= NEGLIGIBLE && rect.height <= NEGLIGIBLE;
		return {
			from,
			where: place,
			seen:
				hasBox &&
				!isOnePixel &&
				style.visibility !== "hidden" &&
				!isHiddenOnPurpose(element),
			box: isInline
				? null
				: {
						width: element.clientWidth,
						height: element.clientHeight,
						contentWidth: element.scrollWidth,
						contentHeight: element.scrollHeight,
						scrollsX: SCROLLS.has(style.overflowX),
						scrollsY: SCROLLS.has(style.overflowY),
						hasAreaCaptionEllipsis:
							element.clientWidth > 0 &&
							element.matches(
								'.card .caption[data-caption="area"] > .caption-text',
							) &&
							style.textOverflow === "ellipsis" &&
							style.whiteSpace === "nowrap" &&
							HIDES.has(style.overflowX),
					},
			clip: hasBox ? clippedBy(element) : null,
		};
	};
	const elements = [];
	for (const element of document.querySelectorAll(MARK)) {
		const from = element.getAttribute("data-field");
		elements.push(measure(element, from, where(element)));
		// a descendant that hides its overflow cuts the text inside it, whatever its parent's size says
		for (const inner of element.querySelectorAll("*")) {
			const style = getComputedStyle(inner);
			if (
				inner.matches(MARK) ||
				!(HIDES.has(style.overflowX) || HIDES.has(style.overflowY))
			)
				continue;
			elements.push(
				measure(inner, from, `${where(inner)} inside ${where(element)}`),
			);
		}
	}
	return { scrollWidth: document.documentElement.scrollWidth, elements };
};
