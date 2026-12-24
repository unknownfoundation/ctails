export const comparisonElement = (tag) => {
	const children = [];
	const classes = new Set();
	const properties = new Map();
	const attributes = new Map();
	return {
		tag,
		textContent: "",
		children,
		classes,
		properties,
		attributes,
		appendChild: (node) => children.push(node),
		prepend: (node) => children.unshift(node),
		classList: {
			add: (name) => classes.add(name),
			remove: (name) => classes.delete(name),
		},
		style: {
			setProperty: (name, value) => properties.set(name, value),
			removeProperty: (name) => properties.delete(name),
		},
		toggleAttribute(name, on) {
			if (on) attributes.set(name, "");
			else attributes.delete(name);
		},
		removeAttribute: (name) => attributes.delete(name),
	};
};
