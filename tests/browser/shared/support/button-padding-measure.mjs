// Let the browser resolve the padding cascade, including media queries, layers and inline declarations.
export const measureTextButtons = () => {
	const elements = [...document.querySelectorAll(".action-button")].filter(
		(button) =>
			button.checkVisibility({ visibilityProperty: true }) &&
			button.getClientRects().length,
	);
	const aButtonFace = (button) =>
		button.querySelector(":scope > span") ?? button;
	const wordsOf = (face) => {
		const walker = document.createTreeWalker(face, NodeFilter.SHOW_TEXT);
		const words = [];
		for (let text = walker.nextNode(); text; text = walker.nextNode()) {
			const style = getComputedStyle(text.parentElement);
			if (
				!text.parentElement.checkVisibility({ visibilityProperty: true }) ||
				style.clipPath !== "none" ||
				style.clip !== "auto" ||
				text.parentElement.closest("svg, .visually-hidden, [hidden]")
			)
				continue;
			words.push(text.data);
		}
		return words.join("").replace(/\s+/g, " ").trim();
	};
	const buttons = elements
		.map((button) => ({ button, face: aButtonFace(button) }))
		.map((row) => ({ ...row, words: wordsOf(row.face) }))
		.filter((row) => row.words);
	const sides = ["top", "right", "bottom", "left"];
	const tokens = [
		"--button-padding",
		"--sheet-action-padding",
		"--button-default-padding",
		"--button-compact-padding",
	];
	const probes = new Map();
	const labels = [];
	const prefix = "--registry-padding-source-";
	const properties = document.createElement("style");
	properties.textContent = sides
		.map(
			(side) =>
				"@property " +
				prefix +
				side +
				' { syntax: "*"; inherits: false; initial-value: none; }',
		)
		.join("\n");
	document.head.append(properties);
	const axes = {
		top: ["block", "start"],
		right: ["inline", "end"],
		bottom: ["block", "end"],
		left: ["inline", "start"],
	};
	const addProbe = ({ style, property, source, selector, name }) => {
		const marker = prefix + name;
		const value = style.getPropertyValue(property);
		const importance = style.getPropertyPriority(property);
		labels.push({ selector, source, property, value });
		style.setProperty(marker, String(labels.length), importance);
		if (!probes.has(style)) probes.set(style, new Set());
		probes.get(style).add(marker);
	};
	const markStyles = (style, source, selector) => {
		if (!style) return;
		const authored = Array.from(style).filter((property) =>
			style.getPropertyValue(property),
		);
		for (const [shorthand, longhands] of [
			["padding", sides.map((side) => `padding-${side}`)],
			["padding-block", ["padding-block-start", "padding-block-end"]],
			["padding-inline", ["padding-inline-start", "padding-inline-end"]],
		]) {
			if (
				style.getPropertyValue(shorthand) &&
				longhands.every((property) => !authored.includes(property))
			)
				authored.push(shorthand);
		}
		for (const property of authored) {
			if (tokens.includes(property))
				addProbe({
					style,
					property,
					source,
					selector,
					name: property.slice(2),
				});
			for (const side of sides) {
				const [axis, edge] = axes[side];
				if (
					[
						"padding",
						`padding-${side}`,
						`padding-${axis}`,
						`padding-${axis}-${edge}`,
					].includes(property)
				) {
					addProbe({ style, property, source, selector, name: side });
				}
			}
		}
	};
	const markRules = (rules, source) => {
		for (const rule of rules) {
			if (rule.selectorText) markStyles(rule.style, source, rule.selectorText);
			if (rule.cssRules) markRules(rule.cssRules, source);
			if (rule.styleSheet)
				markRules(rule.styleSheet.cssRules, rule.styleSheet.href ?? source);
		}
	};
	const nodes = new Set();
	for (const { face } of buttons) {
		for (let node = face; node; node = node.parentElement) nodes.add(node);
	}
	try {
		for (const sheet of document.styleSheets)
			markRules(
				sheet.cssRules,
				sheet.href
					? new URL(sheet.href).pathname.split("/").pop()
					: "inline stylesheet",
			);
		for (const node of nodes) {
			if (!node.hasAttribute("style")) continue;
			markStyles(
				node.style,
				"inline style",
				node.id
					? `#${CSS.escape(node.id)}`
					: node.localName +
							[...node.classList]
								.map((name) => `.${CSS.escape(name)}`)
								.join(""),
			);
		}
		const sourceOf = (style, name) => {
			return labels[Number(style.getPropertyValue(prefix + name)) - 1] ?? null;
		};
		const resolveSources = (style, origin, seen = new Set()) => {
			if (!origin || seen.has(origin)) return [];
			seen.add(origin);
			const referenced = [...origin.value.matchAll(/var\(\s*(--[\w-]+)/g)].map(
				([, name]) => name,
			);
			const token = referenced.find(
				(name) => tokens.includes(name) && style.getPropertyValue(name).trim(),
			);
			return [
				origin,
				...resolveSources(
					style,
					token ? sourceOf(style, token.slice(2)) : null,
					seen,
				),
			];
		};
		return buttons.map(({ button, face, words }) => {
			const style = getComputedStyle(face);
			const box = face.getBoundingClientRect();
			return {
				words,
				button: button.id
					? `#${CSS.escape(button.id)}`
					: button.localName +
						[...button.classList]
							.map((name) => `.${CSS.escape(name)}`)
							.join(""),
				padding: Object.fromEntries(
					sides.map((side) => [
						side,
						parseFloat(style.getPropertyValue(`padding-${side}`)),
					]),
				),
				rules: Object.fromEntries(
					sides.map((side) => [
						side,
						resolveSources(style, sourceOf(style, side)),
					]),
				),
				box: { x: box.x, y: box.y, width: box.width, height: box.height },
				colors: [style.backgroundColor, style.color],
			};
		});
	} finally {
		for (const [style, names] of probes)
			for (const name of names) style.removeProperty(name);
		properties.remove();
	}
};
