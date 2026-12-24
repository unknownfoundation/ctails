// A raster difference can be smoothing only if the visible elements occupy the same geometry and paint.
export const readFrameLayout = (selector = null) => {
	const properties = [
		"color",
		"backgroundColor",
		"backgroundImage",
		"borderColor",
		"borderWidth",
		"borderStyle",
		"borderRadius",
		"outlineColor",
		"outlineWidth",
		"outlineStyle",
		"boxShadow",
		"transform",
		"transformOrigin",
		"translate",
		"rotate",
		"scale",
		"opacity",
		"clipPath",
		"mixBlendMode",
		"fill",
		"stroke",
		"strokeWidth",
		"fontFamily",
		"fontSize",
		"fontWeight",
		"lineHeight",
		"letterSpacing",
		"textAlign",
		"padding",
		"margin",
	];
	const paint = (style) => properties.map((property) => style[property]);
	const root = selector ? document.querySelector(selector) : document.body;
	if (!root) throw Error(`missing frame layout root ${selector}`);
	const elements = [...root.querySelectorAll("*")];
	if (selector) elements.unshift(root);
	const pseudoPaint = (element, name) => {
		const style = getComputedStyle(element, name);
		if (
			style.content === "none" ||
			style.content === "normal" ||
			style.display === "none"
		)
			return null;
		return [
			style.content,
			style.display,
			style.position,
			style.width,
			style.height,
			style.top,
			style.right,
			style.bottom,
			style.left,
			paint(style),
		];
	};
	return elements.flatMap((element) => {
		const { x, y, width, height, right, bottom } =
			element.getBoundingClientRect();
		if (
			!(width && height) ||
			right <= 0 ||
			bottom <= 0 ||
			x >= innerWidth ||
			y >= innerHeight ||
			!element.checkVisibility({ visibilityProperty: true })
		)
			return [];
		const rects = [...element.getClientRects()].map(
			({
				x: leftEdge,
				y: topEdge,
				width: measuredWidth,
				height: measuredHeight,
			}) => [leftEdge, topEdge, measuredWidth, measuredHeight],
		);
		const shape = [
			"d",
			"points",
			"viewBox",
			"cx",
			"cy",
			"r",
			"x",
			"y",
			"width",
			"height",
		].map((name) => element.getAttribute(name));
		return [
			[
				element.tagName,
				element.id,
				element.getAttribute("class"),
				element.childElementCount ? "" : element.textContent,
				rects,
				shape,
				paint(getComputedStyle(element)),
				pseudoPaint(element, "::before"),
				pseudoPaint(element, "::after"),
			],
		];
	});
};
