export const createControlReader = (layout) => {
	// Sample control hit targets, focus covers and the boxes reachable by a window's own scroller.

	const controls = [
		"a[href]",
		"area[href]",
		"button",
		'input:not([type="hidden"])',
		"select",
		"textarea",
		"summary",
		"audio[controls]",
		"video[controls]",
		"label",
		'[contenteditable]:not([contenteditable="false"])',
		'[tabindex]:not([tabindex="-1"])',
		...[
			"button",
			"link",
			"checkbox",
			"radio",
			"switch",
			"tab",
			"slider",
			"spinbutton",
			"combobox",
			"textbox",
			"listbox",
			"option",
			"menuitem",
			"menuitemcheckbox",
			"menuitemradio",
			"treeitem",
			"scrollbar",
		].map((role) => `[role="${role}"]`),
	].join(", ");
	const dialogs = layout.windows;
	const surface = `${dialogs}, [popover]:popover-open`;
	const heading = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
	const isControl = (element) =>
		element.matches(controls) &&
		(element.localName !== "label" || Boolean(element.control));
	const activeModal = () =>
		[...document.querySelectorAll("dialog:modal")].at(-1);
	let modal = activeModal();
	const readModal = () => {
		modal = activeModal();
	};
	const all = () => [...document.querySelectorAll(controls)].filter(isControl);
	const isAvailable = (element) =>
		!(
			element.matches(":disabled") ||
			element.closest('[inert], [aria-disabled="true"]')
		) &&
		(!modal || modal.contains(element)) &&
		(element.localName !== "label" || isAvailable(element.control));
	// Inset by two CSS pixels to stay off shared borders: the browser snaps neighbouring boxes to whole pixels, so the last
	// pixel of a box that touches another belongs to either. Fractions keep the points inside very small controls.
	const CORNER_INSET = 2;
	const SMALL_BOX_DIVISOR = 4;
	// At 45 degrees the rounded hit area starts this fraction of a radius in from its box corner.
	const ARC_INSET = 1 - Math.SQRT1_2;
	// CSS expresses a full box dimension as 100%. Convert the authored percentage to a fraction.
	const FULL_PERCENT = 100;
	const cornerStyles = [
		"borderTopLeftRadius",
		"borderTopRightRadius",
		"borderBottomLeftRadius",
		"borderBottomRightRadius",
	];

	const radiusLength = (length, dimension) => {
		const value = Number.parseFloat(length);
		if (!Number.isFinite(value)) return 0;
		return length.endsWith("%") ? (value * dimension) / FULL_PERCENT : value;
	};

	const pointsFor = (bounds, computed) => {
		const { left, right, top, bottom } = bounds;
		const width = right - left;
		const height = bottom - top;
		const radii = cornerStyles.map((property) => {
			const [horizontal, vertical = horizontal] = computed[property].split(" ");
			return {
				x: radiusLength(horizontal, width),
				y: radiusLength(vertical, height),
			};
		});
		const [topLeft, topRight, bottomLeft, bottomRight] = radii;
		const scale = Math.min(
			1,
			width / (topLeft.x + topRight.x),
			width / (bottomLeft.x + bottomRight.x),
			height / (topLeft.y + bottomLeft.y),
			height / (topRight.y + bottomRight.y),
		);
		const corners = radii.map(({ x, y }, index) => {
			const insetX = Math.min(
				width / 2,
				x * scale * ARC_INSET +
					Math.min(CORNER_INSET, width / SMALL_BOX_DIVISOR),
			);
			const insetY = Math.min(
				height / 2,
				y * scale * ARC_INSET +
					Math.min(CORNER_INSET, height / SMALL_BOX_DIVISOR),
			);
			return {
				x: index % 2 ? right - insetX : left + insetX,
				y: index < 2 ? top + insetY : bottom - insetY,
			};
		});
		return [{ x: (left + right) / 2, y: (top + bottom) / 2 }, ...corners];
	};

	const pinnedAbove = ({ hit, control, x, y }) => {
		for (
			let current = hit;
			current && !current.contains(control);
			current = current.parentElement
		) {
			const position = layout.style(current).position;
			if (position !== "fixed" && position !== "sticky") continue;
			const box = layout.rectangle(current);
			if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) {
				return { selector: layout.selector(current), position, box };
			}
		}
		return null;
	};

	// A pointer lands on a whole pixel, and the browser tests the pixel nearest a fractional point. The sample is moved
	// to that pixel, kept inside its box, so two inline links meeting at a fractional edge are not told apart by luck.
	const snapToPixel = (value, low, high) => {
		const pixel = Math.round(value);
		return pixel >= low && pixel <= high ? pixel : value;
	};

	const readInitialPoint = ({ phase, x, y, scrollports }) => {
		if (
			phase === "initial" &&
			(y < 0 ||
				y >= layout.viewport.bottom ||
				scrollports.some(
					(clip) =>
						(clip.scrollsX &&
							(x < clip.bounds.left || x >= clip.bounds.right)) ||
						(clip.scrollsY && (y < clip.bounds.top || y >= clip.bounds.bottom)),
				))
		)
			return false;
		return true;
	};

	const pointInViewport = (x, y) => {
		return (
			x >= 0 &&
			x < layout.viewport.right &&
			y >= 0 &&
			y < layout.viewport.bottom
		);
	};

	const readPoints = (element, bounds, phase) => {
		const scrollports =
			phase === "initial" ? [...layout.clipAncestors(element)] : [];
		return pointsFor(bounds, layout.style(element)).flatMap((sample) => {
			const x = snapToPixel(sample.x, bounds.left, bounds.right);
			const y = snapToPixel(sample.y, bounds.top, bounds.bottom);
			if (!readInitialPoint({ phase, x, y, scrollports })) return [];
			const inView = pointInViewport(x, y);
			const hit = inView ? document.elementFromPoint(x, y) : null;
			const reaches = Boolean(hit && element.contains(hit));
			// A press on the control a label is for does what a press on the label does.
			const stands = !reaches && Boolean(hit && element.control?.contains(hit));
			// A rotated card's bounding corner lies beside the card, on the box that holds it, which takes the press nowhere.
			const outside =
				!reaches &&
				Boolean(hit?.contains(element)) &&
				layout.style(element).pointerEvents !== "none";
			// The cards of one hand overlap by design, the one on top taking the press. Text of the control's own item is no card.
			const item = element.closest("li");
			const hand = item?.parentElement;
			const sibling =
				!reaches &&
				Boolean(
					hand?.matches(".seat > .hand") &&
						hit &&
						hand.contains(hit) &&
						hit.closest("li") !== item,
				);
			const cover =
				hit && !reaches ? pinnedAbove({ hit, control: element, x, y }) : null;
			return [
				{
					x,
					y,
					reaches,
					stands,
					outside,
					sibling,
					hit: hit ? layout.selector(hit) : null,
					...(cover && { cover }),
				},
			];
		});
	};

	// A wrapped link owns its line fragments. An inline control's own box also holds the blank after its last word, which
	// it shares with the sibling that follows it, so its samples fall on its letters and on the boxes of its pictures.
	const fragmentsOf = (element) => {
		if (layout.style(element).display !== "inline")
			return [...element.getClientRects()];
		const rects = [
			...element.querySelectorAll("svg, img, canvas, video"),
		].flatMap((picture) => [...picture.getClientRects()]);
		const words = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		for (let node = words.nextNode(); node; node = words.nextNode()) {
			if (layout.isScreenReaderOnly(node.parentElement)) continue;
			const first = node.data.search(/\S/);
			if (first === -1) continue;
			const range = document.createRange();
			range.setStart(node, first);
			range.setEnd(node, node.data.trimEnd().length);
			rects.push(...range.getClientRects());
		}
		return rects.length ? rects : [...element.getClientRects()];
	};

	const measureControl = (element, phase) => {
		const bounds = layout.rectangle(element);
		if (!(layout.hasArea(bounds) && layout.isPainted(element))) return null;
		if (
			phase === "initial" &&
			(bounds.bottom <= 0 || bounds.top >= layout.viewport.bottom)
		)
			return null;
		const points = fragmentsOf(element)
			.map(layout.box)
			.filter(layout.hasArea)
			.flatMap((fragment) => readPoints(element, fragment, phase));
		const { clipPath, clip } = layout.style(element);
		return {
			selector: layout.selector(element),
			phase,
			box: bounds,
			points,
			clipping: { clipPath, clip },
		};
	};

	// Where a box of the page that scrolls by itself holds this control, the control's box beside the box that cuts it.
	const readScrollCuts = (element) => {
		const box = layout.rectangle(element);
		if (!(layout.hasArea(box) && layout.isPainted(element))) return [];
		return [...layout.verticalScrollBoxes(element)].map(
			({ selector, bounds, inWindow, pinned }) => ({
				selector: layout.selector(element),
				kind: "control",
				clipper: selector,
				inWindow,
				pinned,
				box,
				bounds,
			}),
		);
	};

	const isInView = (element) => {
		const box = layout.rectangle(element);
		let shown = layout.intersect(box, layout.viewport);
		for (const clip of layout.clipAncestors(element)) {
			shown = layout.intersect(shown, clip.bounds, {
				x: clip.clipsX || clip.scrollsX,
				y: clip.clipsY || clip.scrollsY,
			});
		}
		return (
			box.left === shown.left &&
			box.right === shown.right &&
			box.top === shown.top &&
			box.bottom === shown.bottom
		);
	};

	const windowFit = (target, window) => {
		const windowBox = layout.rectangle(window);
		let bounds = layout.intersect(layout.viewport, windowBox);
		for (const clip of layout.clipAncestors(target)) {
			bounds = layout.intersect(bounds, clip.bounds, {
				x: clip.clipsX || clip.scrollsX,
				y: clip.clipsY || clip.scrollsY,
			});
		}
		return { box: layout.rectangle(target), bounds };
	};

	const isPinned = (target, window) => {
		for (
			let element = target;
			element !== window;
			element = element.parentElement
		) {
			const position = layout.style(element).position;
			if (position === "fixed" || position === "sticky") return true;
		}
		return false;
	};

	const measureWindowTarget = (target, window, kind) => {
		const initial = windowFit(target, window);
		const scrollers = [...layout.clipAncestors(target)].filter(
			({ element, scrollsX, scrollsY }) =>
				window.contains(element) && (scrollsX || scrollsY),
		);
		const { box, bounds } = initial;
		let scrolled = null;
		if (
			scrollers.length &&
			kind !== "pinned action" &&
			(box.left < bounds.left ||
				box.right > bounds.right ||
				box.top < bounds.top ||
				box.bottom > bounds.bottom)
		) {
			const positions = layout.scrollPositions(target);
			for (const { element, scrollsX, scrollsY } of scrollers) {
				const targetBox = layout.rectangle(target);
				const frame = layout.intersect(
					layout.clientBox(element),
					layout.viewport,
				);
				const left = scrollsX
					? (targetBox.left + targetBox.right - frame.left - frame.right) / 2
					: 0;
				const top = scrollsY
					? (targetBox.top + targetBox.bottom - frame.top - frame.bottom) / 2
					: 0;
				element.scrollBy({ left, top, behavior: "instant" });
			}
			scrolled = windowFit(target, window);
			layout.restoreScroll(positions);
		}
		return { selector: layout.selector(target), kind, initial, scrolled };
	};

	const measureWindows = () => {
		return [...document.querySelectorAll(dialogs)]
			.filter(
				(window) =>
					layout.isPainted(window) &&
					!window.closest("[inert]") &&
					(!modal || modal.contains(window)),
			)
			.map((window) => {
				const belongs = (element) =>
					element.closest(surface) === window && layout.isPainted(element);
				const names =
					window.getAttribute("aria-labelledby")?.trim().split(/\s+/) ?? [];
				const labels = names
					.map((id) => document.getElementById(id))
					.filter((element) => element && belongs(element));
				const title = labels.length
					? labels
					: [[...window.querySelectorAll(heading)].find(belongs)].filter(
							Boolean,
						);
				const actions = [...window.querySelectorAll(controls)].filter(
					(element) => isControl(element) && belongs(element),
				);
				// A window that is neither pinned over the page nor in the top layer is a section the page scroll brings in.
				const flowing = !(
					window.matches(":modal") ||
					["fixed", "sticky", "absolute"].includes(
						layout.style(window).position,
					)
				);
				return {
					selector: layout.selector(window),
					flowing,
					targets: [
						...title.map((target) =>
							measureWindowTarget(target, window, "heading"),
						),
						...actions.map((target) =>
							measureWindowTarget(
								target,
								window,
								isPinned(target, window) ? "pinned action" : "action",
							),
						),
					],
				};
			});
	};

	return {
		all,
		isControl,
		isAvailable,
		isInView,
		readModal,
		measureControl,
		readScrollCuts,
		measureWindows,
	};
};
